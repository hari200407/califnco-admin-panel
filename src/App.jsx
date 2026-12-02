import { useEffect, useMemo, useState } from "react";

import {
    collection,
    onSnapshot,
    orderBy,
    query,
    where,
    doc,
    updateDoc,
    serverTimestamp,
} from "firebase/firestore";

import { signOut } from "firebase/auth";

import { db, auth } from "./firebase/firebase";
import { adminLogin } from "./services/adminAuthService";
import { PRODUCT_IMAGE_BY_ID, PRODUCT_IMAGE_BY_NAME } from "./data/productImages";

import "./App.css";

const ORDER_STATUSES = [
    "Pending",
    "Confirmed",
    "Shipped",
    "Delivered",
    "Cancelled",
];

const SERVICE_STATUSES = [
    "Pending",
    "Assigned",
    "In Progress",
    "Completed",
    "Rejected",
];

const NAV_ITEMS = [
    { id: "overview", label: "Overview", icon: "▦" },
    { id: "orders", label: "Orders", icon: "▤" },
    { id: "customers", label: "Customers", icon: "♙" },
    { id: "dealers", label: "Dealers", icon: "▣" },
    { id: "services", label: "Services", icon: "⚙" },
];

const money = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN")}`;

function App() {
    const [admin, setAdmin] = useState(null);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loginLoading, setLoginLoading] = useState(false);
    const [error, setError] = useState("");

    const [activePage, setActivePage] = useState("overview");
    const [orders, setOrders] = useState([]);
    const [dealers, setDealers] = useState([]);
    const [services, setServices] = useState([]);
    const [updatingServiceId, setUpdatingServiceId] = useState(null);
    const [dataLoading, setDataLoading] = useState(false);
    const [dataError, setDataError] = useState("");

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [updatingOrder, setUpdatingOrder] = useState(false);

    const [orderSearch, setOrderSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    // ADMIN LOGIN
    const handleLogin = async (event) => {
        event.preventDefault();
        setError("");

        if (!email.trim() || !password) {
            setError("Enter your admin email and password.");
            return;
        }

        try {
            setLoginLoading(true);
            const adminData = await adminLogin(email, password);
            setAdmin(adminData);
            setPassword("");
        } catch (err) {
            console.error("Admin login error:", err);
            setError(
                err.code === "auth/invalid-credential"
                    ? "Incorrect email or password."
                    : err.message || "Unable to sign in."
            );
        } finally {
            setLoginLoading(false);
        }
    };

    // LIVE ORDERS
    useEffect(() => {
        if (!admin) return;

        setDataLoading(true);
        setDataError("");

        const ordersQuery = query(
            collection(db, "orders"),
            orderBy("createdAt", "desc")
        );

        const unsubscribe = onSnapshot(
            ordersQuery,
            (snapshot) => {
                const list = snapshot.docs.map((item) => ({
                    id: item.id,
                    ...item.data(),
                }));

                setOrders(list);
                setDataLoading(false);
            },
            (err) => {
                console.error("Orders listener:", err);
                setDataError(`Could not load orders: ${err.message}`);
                setDataLoading(false);
            }
        );

        return unsubscribe;
    }, [admin]);

    // LIVE DEALER PROFILES
    useEffect(() => {
        if (!admin) return;

        const dealerQuery = query(
            collection(db, "users"),
            where("role", "==", "dealer")
        );

        const unsubscribe = onSnapshot(
            dealerQuery,
            (snapshot) => {
                setDealers(
                    snapshot.docs.map((item) => ({
                        id: item.id,
                        ...item.data(),
                    }))
                );
            },
            (err) => {
                console.error("Dealer listener:", err);
                setDataError(
                    `Could not load dealers: ${err.message}`
                );
            }
        );

        return unsubscribe;
    }, [admin]);

    // LIVE SERVICE BOOKINGS
    useEffect(() => {
        if (!admin) return;

        const servicesQuery = query(
            collection(db, "serviceBookings"),
            orderBy("createdAt", "desc")
        );

        const unsubscribe = onSnapshot(
            servicesQuery,
            (snapshot) => {
                setServices(
                    snapshot.docs.map((item) => ({
                        id: item.id,
                        ...item.data(),
                    }))
                );
            },
            (err) => {
                console.error("Service bookings listener:", err);
                setDataError(`Could not load service bookings: ${err.message}`);
            }
        );

        return unsubscribe;
    }, [admin]);

    // UPDATE SERVICE BOOKING STATUS
    const handleServiceStatusChange = async (serviceId, newStatus) => {
        try {
            setUpdatingServiceId(serviceId);
            await updateDoc(doc(db, "serviceBookings", serviceId), {
                serviceStatus: newStatus,
                updatedAt: serverTimestamp(),
            });
        } catch (err) {
            console.error("Service status update:", err);
            alert(`Could not update service booking: ${err.message}`);
        } finally {
            setUpdatingServiceId(null);
        }
    };

    // CUSTOMERS DERIVED FROM ORDERS
    const customers = useMemo(() => {
        const customerMap = new Map();

        orders.forEach((order) => {
            if (!order.customerId) return;

            const existing = customerMap.get(order.customerId);

            if (!existing) {
                customerMap.set(order.customerId, {
                    id: order.customerId,
                    name: order.customerName || "Customer",
                    email: order.customerEmail || "",
                    phone: order.phone || "",
                    address: order.deliveryAddress || "",
                    orderCount: 1,
                    totalSpent: Number(order.totalAmount || 0),
                });
            } else {
                existing.orderCount += 1;
                existing.totalSpent += Number(order.totalAmount || 0);
            }
        });

        return Array.from(customerMap.values());
    }, [orders]);

    // STATISTICS
    const pendingOrders = orders.filter(
        (order) => order.orderStatus === "Pending"
    ).length;

    const deliveredOrders = orders.filter(
        (order) => order.orderStatus === "Delivered"
    ).length;

    const orderValue = orders
        .filter((order) => order.orderStatus !== "Cancelled")
        .reduce(
            (sum, order) => sum + Number(order.totalAmount || 0),
            0
        );

    // FILTERED ORDERS
    const filteredOrders = orders.filter((order) => {
        const search = orderSearch.toLowerCase();

        const matchesSearch =
            (order.customerName || "").toLowerCase().includes(search) ||
            (order.customerEmail || "").toLowerCase().includes(search) ||
            order.id.toLowerCase().includes(search);

        const matchesStatus =
            statusFilter === "All" ||
            order.orderStatus === statusFilter;

        return matchesSearch && matchesStatus;
    });

    // UPDATE ORDER STATUS
    const handleStatusChange = async (orderId, newStatus) => {
        try {
            setUpdatingOrder(true);

            await updateDoc(doc(db, "orders", orderId), {
                orderStatus: newStatus,
                updatedAt: serverTimestamp(),
            });

            setSelectedOrder((current) =>
                current?.id === orderId
                    ? { ...current, orderStatus: newStatus }
                    : current
            );

        } catch (err) {
            console.error("Order status update:", err);
            alert(`Could not update order: ${err.message}`);
        } finally {
            setUpdatingOrder(false);
        }
    };


    const handleDealerDecision = async (dealerId, decision) => {
        try {
            await updateDoc(doc(db, "users", dealerId), {
                approvalStatus: decision,
                updatedAt: serverTimestamp(),
            });

            alert(
                decision === "Approved"
                    ? "Dealer approved successfully!"
                    : "Dealer rejected successfully!"
            );
        } catch (err) {
            console.error("Dealer approval error:", err);
            alert("Unable to update dealer: " + err.message);
        }
    };


    // LOGOUT
    const handleLogout = async () => {
        try {
            await signOut(auth);
            setAdmin(null);
            setOrders([]);
            setDealers([]);
            setServices([]);
            setSelectedOrder(null);
            setActivePage("overview");
        } catch (err) {
            alert(`Logout failed: ${err.message}`);
        }
    };

    // LOGIN PAGE
    if (!admin) {
        return (
            <div className="login-page">
                <div className="login-brand-panel">
                    <div className="login-brand">
                        <span className="brand-mark">C</span>
                        <span>CALIFNCO</span>
                    </div>

                    <div className="login-brand-copy">
                        <span className="eyebrow">BUSINESS MANAGEMENT</span>
                        <h1>Your business.<br />One clear view.</h1>
                        <p>
                            Manage orders, customers and dealer
                            relationships from one workspace.
                        </p>
                    </div>

                    <span className="login-copyright">
                        © 2026 Califnco
                    </span>
                </div>

                <div className="login-form-panel">
                    <form className="login-form" onSubmit={handleLogin}>
                        <span className="form-kicker">ADMINISTRATION</span>
                        <h2>Welcome back</h2>
                        <p>Sign in to continue to your workspace.</p>

                        <label htmlFor="admin-email">Email address</label>
                        <input
                            id="admin-email"
                            type="email"
                            autoComplete="username"
                            placeholder="Enter your admin email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />

                        <label htmlFor="admin-password">Password</label>
                        <input
                            id="admin-password"
                            type="password"
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />

                        {error && <div className="form-error">{error}</div>}

                        <button
                            className="primary-button login-submit"
                            type="submit"
                            disabled={loginLoading}
                        >
                            {loginLoading ? "Signing in..." : "Sign in"}
                            <span>→</span>
                        </button>

                        <div className="login-security">
                            <span>▣</span>
                            Secure administrator access
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    const pageTitle = {
        overview: "Overview",
        orders: "Orders",
        customers: "Customers",
        dealers: "Dealers",
        services: "Services",
    }[activePage];

    return (
        <div className="admin-shell">

            <aside className="sidebar">
                <div className="sidebar-logo">
                    <span className="brand-mark">C</span>
                    <span>CALIFNCO</span>
                </div>

                <div className="sidebar-section-label">WORKSPACE</div>

                <nav className="sidebar-nav">
                    {NAV_ITEMS.map((item) => (
                        <button
                            key={item.id}
                            className={`nav-button ${
                                activePage === item.id ? "active" : ""
                            }`}
                            onClick={() => {
                                setActivePage(item.id);
                                setDataError("");
                            }}
                        >
                            <span className="nav-icon">{item.icon}</span>
                            <span>{item.label}</span>

                            {item.id === "orders" &&
                                orders.length > 0 &&
                                activePage !== "orders" && (
                                    <span className="nav-count">{orders.length}</span>
                                )}
                            {item.id === "services" &&
                                services.length > 0 &&
                                activePage !== "services" && (
                                    <span className="nav-count">{services.length}</span>
                                )}
                        </button>
                    ))}
                </nav>

                <div className="sidebar-bottom">
                    <div className="sidebar-admin">
                        <div className="admin-avatar">
                            {(admin.name || "A").charAt(0).toUpperCase()}
                        </div>

                        <div className="sidebar-admin-info">
                            <strong>{admin.name || "Administrator"}</strong>
                            <span>Administrator</span>
                        </div>
                    </div>

                    <button
                        className="logout-button"
                        onClick={handleLogout}
                    >
                        <span>↪</span> Sign out
                    </button>
                </div>
            </aside>

            <main className="main-area">
                <header className="top-header">
                    <div>
                        <div className="breadcrumb">
                            Workspace <span>/</span> {pageTitle}
                        </div>
                        <h1>{pageTitle}</h1>
                    </div>

                    <div className="header-right">
                        <div className="sync-status">
                            <span className="sync-dot"></span>
                            Live data
                        </div>

                        <div className="header-avatar">
                            {(admin.name || "A").charAt(0).toUpperCase()}
                        </div>
                    </div>
                </header>

                <div className="page-content">

                    {dataError && (
                        <div className="form-error page-error">
                            {dataError}
                        </div>
                    )}

                    {activePage === "overview" && (
                        <>
                            <section className="welcome-row">
                                <div>
                                    <span className="form-kicker">
                                        STORE PERFORMANCE
                                    </span>
                                    <h2>Good to see you, {admin.name}.</h2>
                                    <p>
                                        Here's what's happening with your store today.
                                    </p>
                                </div>

                                <div className="today-chip">
                                    <span className="sync-dot"></span>
                                    Firestore connected
                                </div>
                            </section>

                            <section className="stats-grid">
                                <StatCard
                                    label="Total orders"
                                    value={orders.length}
                                    icon="▤"
                                    tone="blue"
                                    note="All recorded orders"
                                />
                                <StatCard
                                    label="Awaiting action"
                                    value={pendingOrders}
                                    icon="◷"
                                    tone="amber"
                                    note="Orders pending confirmation"
                                />
                                <StatCard
                                    label="Delivered"
                                    value={deliveredOrders}
                                    icon="✓"
                                    tone="green"
                                    note="Successfully delivered"
                                />
                                <StatCard
                                    label="Order value"
                                    value={money(orderValue)}
                                    icon="₹"
                                    tone="violet"
                                    note="Excludes cancelled orders"
                                />
                            </section>

                            <section className="content-card">
                                <div className="card-heading">
                                    <div>
                                        <h3>Recent orders</h3>
                                        <p>Latest orders placed by customers</p>
                                    </div>

                                    <button
                                        className="text-button"
                                        onClick={() => setActivePage("orders")}
                                    >
                                        View all orders →
                                    </button>
                                </div>

                                <OrderTable
                                    orders={orders.slice(0, 5)}
                                    loading={dataLoading}
                                    onView={setSelectedOrder}
                                />
                            </section>

                            <section className="quick-grid">
                                <button
                                    className="quick-card"
                                    onClick={() => setActivePage("orders")}
                                >
                                    <span className="quick-icon blue">▤</span>
                                    <span>
                                        <strong>Manage orders</strong>
                                        <small>Review and update customer orders</small>
                                    </span>
                                    <b>→</b>
                                </button>

                                <button
                                    className="quick-card"
                                    onClick={() => setActivePage("dealers")}
                                >
                                    <span className="quick-icon violet">▣</span>
                                    <span>
                                        <strong>Dealer accounts</strong>
                                        <small>View registered dealer profiles</small>
                                    </span>
                                    <b>→</b>
                                </button>
                            </section>
                        </>
                    )}

                    {activePage === "orders" && (
                        <section className="content-card page-card">
                            <div className="card-heading">
                                <div>
                                    <h3>All orders</h3>
                                    <p>
                                        View and manage orders from your mobile app.
                                    </p>
                                </div>
                                <span className="count-chip">
                                    {orders.length} total
                                </span>
                            </div>

                            <div className="filter-row">
                                <input
                                    className="search-input"
                                    placeholder="Search customer, email or order ID..."
                                    value={orderSearch}
                                    onChange={(e) => setOrderSearch(e.target.value)}
                                />

                                <select
                                    className="filter-select"
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                >
                                    <option>All</option>
                                    {ORDER_STATUSES.map((status) => (
                                        <option key={status}>{status}</option>
                                    ))}
                                </select>
                            </div>

                            <OrderTable
                                orders={filteredOrders}
                                loading={dataLoading}
                                onView={setSelectedOrder}
                            />
                        </section>
                    )}

                    {activePage === "customers" && (
                        <section className="content-card page-card">
                            <div className="card-heading">
                                <div>
                                    <h3>Customers</h3>
                                    <p>
                                        Customer profiles derived from placed orders.
                                    </p>
                                </div>
                                <span className="count-chip">
                                    {customers.length} customers
                                </span>
                            </div>

                            {customers.length === 0 ? (
                                <EmptyState
                                    title="No customers yet"
                                    description="Customers will appear here after placing an order."
                                />
                            ) : (
                                <div className="table-scroll">
                                    <table className="data-table">
                                        <thead>
                                        <tr>
                                            <th>Customer</th>
                                            <th>Phone</th>
                                            <th>Orders</th>
                                            <th>Order value</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {customers.map((customer) => (
                                            <tr key={customer.id}>
                                                <td>
                                                    <strong>{customer.name}</strong>
                                                    <small>{customer.email}</small>
                                                </td>
                                                <td>{customer.phone || "—"}</td>
                                                <td>{customer.orderCount}</td>
                                                <td>
                                                    <strong>
                                                        {money(customer.totalSpent)}
                                                    </strong>
                                                </td>
                                            </tr>
                                        ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}


                    {activePage === "dealers" && (
                        <section className="content-card page-card">
                            <div className="card-heading">
                                <div>
                                    <h3>Dealer management</h3>
                                    <p>Review and manage dealer registrations.</p>
                                </div>

                                <span className="count-chip">
                {dealers.length} dealers
            </span>
                            </div>

                            {dealers.length === 0 ? (
                                <EmptyState
                                    title="No dealer accounts found"
                                    description="New dealer registrations will appear here."
                                />
                            ) : (
                                <div className="table-scroll">
                                    <table className="data-table">
                                        <thead>
                                        <tr>
                                            <th>Dealer</th>
                                            <th>Email</th>
                                            <th>Approval status</th>
                                            <th>Actions</th>
                                        </tr>
                                        </thead>

                                        <tbody>
                                        {dealers.map((dealer) => {
                                            const status =
                                                dealer.approvalStatus || "Pending";

                                            return (
                                                <tr key={dealer.id}>
                                                    <td>
                                                        <strong>
                                                            {dealer.name || "Unnamed dealer"}
                                                        </strong>
                                                    </td>

                                                    <td>{dealer.email || "—"}</td>

                                                    <td>
                                                        <StatusBadge status={status} />
                                                    </td>

                                                    <td>
                                                        {status === "Pending" ? (
                                                            <div className="dealer-actions">
                                                                <button
                                                                    className="approve-button"
                                                                    onClick={() =>
                                                                        handleDealerDecision(
                                                                            dealer.id,
                                                                            "Approved"
                                                                        )
                                                                    }
                                                                >
                                                                    Approve
                                                                </button>

                                                                <button
                                                                    className="reject-button"
                                                                    onClick={() =>
                                                                        handleDealerDecision(
                                                                            dealer.id,
                                                                            "Rejected"
                                                                        )
                                                                    }
                                                                >
                                                                    Reject
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="helper-note">
                                                Decision recorded
                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    {activePage === "services" && (
                        <section className="content-card page-card">
                            <div className="card-heading">
                                <div>
                                    <h3>Service desk</h3>
                                    <p>Review customer service requests and update their progress.</p>
                                </div>
                                <span className="count-chip">{services.length} requests</span>
                            </div>

                            <div className="service-summary">
                                <div><strong>{services.filter((item) => (item.serviceStatus || "Pending") === "Pending").length}</strong><span>Pending</span></div>
                                <div><strong>{services.filter((item) => item.serviceStatus === "Assigned").length}</strong><span>Assigned</span></div>
                                <div><strong>{services.filter((item) => item.serviceStatus === "In Progress").length}</strong><span>In progress</span></div>
                                <div><strong>{services.filter((item) => item.serviceStatus === "Completed").length}</strong><span>Completed</span></div>
                            </div>

                            {services.length === 0 ? (
                                <EmptyState
                                    title="No service requests yet"
                                    description="Customer service bookings will appear here when submitted from the mobile app."
                                />
                            ) : (
                                <div className="table-scroll">
                                    <table className="data-table">
                                        <thead>
                                        <tr>
                                            <th>Request</th>
                                            <th>Customer</th>
                                            <th>Service type</th>
                                            <th>Preferred date</th>
                                            <th>Phone</th>
                                            <th>Status</th>
                                            <th>Update status</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {services.map((service) => {
                                            const status = service.serviceStatus || "Pending";
                                            return (
                                                <tr key={service.id}>
                                                    <td><strong>#{service.id.slice(0, 8)}</strong></td>
                                                    <td>
                                                        <strong>{service.customerName || service.name || "Customer"}</strong>
                                                        <small>{service.customerEmail || service.email || ""}</small>
                                                    </td>
                                                    <td>{service.serviceType || service.serviceName || "General service"}</td>
                                                    <td>{service.preferredDate || service.bookingDate || "—"}</td>
                                                    <td>{service.phone || "—"}</td>
                                                    <td><StatusBadge status={status} /></td>
                                                    <td>
                                                        <select
                                                            className="service-status-select"
                                                            value={status}
                                                            disabled={updatingServiceId === service.id}
                                                            onChange={(event) => handleServiceStatusChange(service.id, event.target.value)}
                                                        >
                                                            {SERVICE_STATUSES.map((option) => (
                                                                <option key={option} value={option}>{option}</option>
                                                            ))}
                                                        </select>
                                                        {updatingServiceId === service.id && (
                                                            <small className="helper-note">Saving...</small>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                </div>
            </main>

            {selectedOrder && (
                <OrderModal
                    order={selectedOrder}
                    updating={updatingOrder}
                    onClose={() => setSelectedOrder(null)}
                    onStatusChange={handleStatusChange}
                />
            )}
        </div>
    );
}

function StatCard({ label, value, icon, tone, note }) {
    return (
        <article className="stat-card">
            <div className={`stat-icon ${tone}`}>{icon}</div>
            <p className="stat-label">{label}</p>
            <h2>{value}</h2>
            <span className="stat-note">{note}</span>
        </article>
    );
}

function OrderTable({ orders, loading, onView }) {
    if (loading) {
        return <div className="table-message">Loading orders...</div>;
    }

    if (orders.length === 0) {
        return (
            <div className="table-message">
                No orders found.
            </div>
        );
    }

    return (
        <div className="table-scroll">
            <table className="data-table">
                <thead>
                <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th></th>
                </tr>
                </thead>

                <tbody>
                {orders.map((order) => (
                    <tr key={order.id}>
                        <td>
                            <strong>#{order.id.slice(0, 8)}</strong>
                        </td>
                        <td>
                            <strong>{order.customerName || "Customer"}</strong>
                            <small>{order.customerEmail}</small>
                        </td>
                        <td>
                            {order.totalItems || order.items?.length || 0}
                        </td>
                        <td>
                            <strong>{money(order.totalAmount)}</strong>
                        </td>
                        <td>{order.paymentMethod || "—"}</td>
                        <td>
                            <StatusBadge status={order.orderStatus} />
                        </td>
                        <td>
                            <button
                                className="view-button"
                                onClick={() => onView(order)}
                            >
                                Details
                            </button>
                        </td>
                    </tr>
                ))}
                </tbody>
            </table>
        </div>
    );
}

function StatusBadge({ status }) {
    const safeStatus = status || "Pending";

    return (
        <span className={`status-badge ${safeStatus.toLowerCase()}`}>
            {safeStatus}
        </span>
    );
}

function EmptyState({ title, description }) {
    return (
        <div className="empty-state">
            <div className="empty-state-icon">▤</div>
            <h3>{title}</h3>
            <p>{description}</p>
        </div>
    );
}

function OrderModal({ order, updating, onClose, onStatusChange }) {
    return (
        <div className="modal-backdrop" onClick={onClose}>
            <section
                className="order-modal"
                onClick={(event) => event.stopPropagation()}
            >
                <header className="modal-header">
                    <div>
                        <span className="form-kicker">ORDER DETAILS</span>
                        <h2>#{order.id}</h2>
                    </div>
                    <button className="modal-close" onClick={onClose}>×</button>
                </header>

                <div className="modal-section">
                    <h3>Customer information</h3>
                    <DetailRow label="Name" value={order.customerName} />
                    <DetailRow label="Email" value={order.customerEmail} />
                    <DetailRow label="Phone" value={order.phone} />
                    <DetailRow label="Delivery address" value={order.deliveryAddress} />
                </div>

                <div className="modal-section">
                    <h3>Products ordered</h3>

                    {(order.items || []).map((item, index) => {
                        const productId = item.productId || item.productID || item.id;
                        const productImage =
                            PRODUCT_IMAGE_BY_ID[productId] ||
                            PRODUCT_IMAGE_BY_NAME[item.productName] ||
                            null;

                        return (
                            <div className="modal-product" key={index}>
                                <div className="modal-product-info">
                                    {productImage ? (
                                        <img
                                            className="modal-product-image"
                                            src={productImage}
                                            alt={item.productName || "Product"}
                                            loading="lazy"
                                        />
                                    ) : (
                                        <div className="modal-product-image modal-product-image-fallback" aria-hidden="true">
                                            ▦
                                        </div>
                                    )}
                                    <div>
                                        <strong>{item.productName}</strong>
                                        <small>
                                            {money(item.price)} × {item.quantity}
                                        </small>
                                    </div>
                                </div>
                                <strong>{money(item.subtotal)}</strong>
                            </div>
                        );
                    })}
                </div>

                <div className="modal-total">
                    <span>Total amount</span>
                    <strong>{money(order.totalAmount)}</strong>
                </div>

                <div className="modal-section">
                    <h3>Update order status</h3>
                    <select
                        className="status-select"
                        value={order.orderStatus || "Pending"}
                        disabled={updating}
                        onChange={(event) =>
                            onStatusChange(order.id, event.target.value)
                        }
                    >
                        {ORDER_STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {status}
                            </option>
                        ))}
                    </select>
                    {updating && (
                        <small className="helper-note">Saving status...</small>
                    )}
                </div>
            </section>
        </div>
    );
}

function DetailRow({ label, value }) {
    return (
        <div className="detail-row">
            <span>{label}</span>
            <strong>{value || "—"}</strong>
        </div>
    );
}

export default App;
