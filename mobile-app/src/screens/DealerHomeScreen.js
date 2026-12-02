
import React, { useEffect, useMemo, useState } from "react";

import {
    View,
    Text,
    TextInput,
    ScrollView,
    TouchableOpacity,
    StyleSheet,
    Alert,
    Modal,
    ActivityIndicator,
} from "react-native";

import {
    addDoc,
    collection,
    onSnapshot,
    query,
    where,
    serverTimestamp,
} from "firebase/firestore";

import { db } from "../services/firebase";
import products from "../data/products";
import ProductVisual from "../components/ProductVisual";

const categories = [
    "All",
    "Purifiers",
    "Dispensers",
    "Pumps",
    "Filters",
    "Spares",
];

export default function DealerHomeScreen({ currentUser, onLogout }) {
    const [search, setSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");

    const [cart, setCart] = useState([]);
    const [cartVisible, setCartVisible] = useState(false);

    const [activeTab, setActiveTab] = useState("catalog");
    const [orders, setOrders] = useState([]);

    const [phone, setPhone] = useState(currentUser.phone || "");
    const [address, setAddress] = useState(currentUser.address || "");

    const [placingOrder, setPlacingOrder] = useState(false);

    // Only approved dealers should access this screen.
    useEffect(() => {
        if (currentUser?.approvalStatus !== "Approved") {
            return;
        }

        const ordersQuery = query(
            collection(db, "orders"),
            where("dealerId", "==", currentUser.uid)
        );

        const unsubscribe = onSnapshot(
            ordersQuery,
            (snapshot) => {
                const dealerOrders = snapshot.docs.map((document) => ({
                    id: document.id,
                    ...document.data(),
                }));

                dealerOrders.sort((a, b) => {
                    const dateA = a.createdAt?.toDate?.()?.getTime() || 0;
                    const dateB = b.createdAt?.toDate?.()?.getTime() || 0;
                    return dateB - dateA;
                });

                setOrders(dealerOrders);
            },
            (error) => {
                console.error("Dealer orders error:", error);
            }
        );

        return unsubscribe;
    }, [currentUser?.uid, currentUser?.approvalStatus]);

    const filteredProducts = useMemo(() => {
        return products.filter((product) => {
            const matchesCategory =
                selectedCategory === "All" ||
                product.category === selectedCategory;

            const matchesSearch = product.name
                .toLowerCase()
                .includes(search.toLowerCase());

            return matchesCategory && matchesSearch;
        });
    }, [search, selectedCategory]);

    const cartCount = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

    const cartTotal = cart.reduce(
        (total, item) => total + item.dealerPrice * item.quantity,
        0
    );

    const addToCart = (product) => {
        if (product.stock <= 0) {
            Alert.alert("Out of Stock", "This product is currently unavailable.");
            return;
        }

        setCart((previousCart) => {
            const existing = previousCart.find(
                (item) => item.id === product.id
            );

            if (existing) {
                if (existing.quantity >= product.stock) {
                    Alert.alert("Stock Limit", "You have reached the available stock.");
                    return previousCart;
                }

                return previousCart.map((item) =>
                    item.id === product.id
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            }

            return [...previousCart, { ...product, quantity: 1 }];
        });
    };

    const changeQuantity = (productId, change) => {
        setCart((previousCart) =>
            previousCart
                .map((item) =>
                    item.id === productId
                        ? {
                            ...item,
                            quantity: Math.min(
                                item.stock,
                                item.quantity + change
                            ),
                        }
                        : item
                )
                .filter((item) => item.quantity > 0)
        );
    };

    const placeDealerOrder = async () => {
        if (cart.length === 0) {
            Alert.alert("Empty Cart", "Please add products first.");
            return;
        }

        if (!phone.trim() || !address.trim()) {
            Alert.alert(
                "Missing Details",
                "Please enter your phone number and delivery address."
            );
            return;
        }

        if (!/^[0-9]{10}$/.test(phone.trim())) {
            Alert.alert("Invalid Phone", "Enter a valid 10-digit phone number.");
            return;
        }

        if (currentUser?.approvalStatus !== "Approved") {
            Alert.alert("Not Approved", "Your dealer account is not approved.");
            return;
        }

        setPlacingOrder(true);

        try {
            const dealerName =
                currentUser.businessName ||
                currentUser.name ||
                "Dealer";

            const orderData = {
                customerId: currentUser.uid,
                customerName: dealerName,
                customerEmail: currentUser.email || "",

                dealerId: currentUser.uid,
                dealerName: currentUser.name || "",
                businessName: currentUser.businessName || "",

                phone: phone.trim(),
                deliveryAddress: address.trim(),

                items: cart.map((item) => ({
                    productId: item.id,
                    productName: item.name,
                    category: item.category,
                    price: item.dealerPrice,
                    quantity: item.quantity,
                    subtotal: item.dealerPrice * item.quantity,
                })),

                totalAmount: cartTotal,
                totalItems: cartCount,

                orderStatus: "Pending",
                paymentStatus: "Pending",
                paymentMethod: "Cash on Delivery",
                orderType: "Dealer",

                createdAt: serverTimestamp(),
            };

            const orderRef = await addDoc(
                collection(db, "orders"),
                orderData
            );

            setCart([]);
            setPhone(currentUser.phone || "");
            setAddress("");
            setCartVisible(false);
            setActiveTab("orders");

            Alert.alert(
                "Wholesale Order Placed!",
                `Order ID:\n${orderRef.id}\n\nTotal: ₹${cartTotal.toLocaleString("en-IN")}`
            );
        } catch (error) {
            console.error("Dealer order error:", error);

            Alert.alert(
                "Order Failed",
                error.message || "Unable to place your order."
            );
        } finally {
            setPlacingOrder(false);
        }
    };

    const formatDate = (timestamp) => {
        if (!timestamp?.toDate) return "Just now";
        return timestamp.toDate().toLocaleDateString("en-IN");
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <View>
                    <Text style={styles.brand}>CALIFNCO</Text>
                    <Text style={styles.headerSubtitle}>Dealer Wholesale Portal</Text>
                    <Text style={styles.greeting}>
                        Welcome, {currentUser.businessName || currentUser.name}
                    </Text>
                </View>

                <TouchableOpacity onPress={onLogout} style={styles.logoutButton}>
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.tabContainer}>
                <TouchableOpacity
                    style={[styles.tab, activeTab === "catalog" && styles.activeTab]}
                    onPress={() => setActiveTab("catalog")}
                >
                    <Text style={[styles.tabText, activeTab === "catalog" && styles.activeTabText]}>
                        Wholesale Catalog
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.tab, activeTab === "orders" && styles.activeTab]}
                    onPress={() => setActiveTab("orders")}
                >
                    <Text style={[styles.tabText, activeTab === "orders" && styles.activeTabText]}>
                        My Orders ({orders.length})
                    </Text>
                </TouchableOpacity>
            </View>

            {activeTab === "catalog" ? (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.content}
                >
                    <View style={styles.banner}>
                        <Text style={styles.bannerTitle}>Wholesale Pricing</Text>
                        <Text style={styles.bannerSubtitle}>
                            Exclusive dealer prices across our product range.
                        </Text>
                    </View>

                    <TextInput
                        style={styles.search}
                        placeholder="Search products..."
                        value={search}
                        onChangeText={setSearch}
                    />

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.categories}
                    >
                        {categories.map((category) => (
                            <TouchableOpacity
                                key={category}
                                style={[
                                    styles.category,
                                    selectedCategory === category && styles.selectedCategory,
                                ]}
                                onPress={() => setSelectedCategory(category)}
                            >
                                <Text
                                    style={[
                                        styles.categoryText,
                                        selectedCategory === category && styles.selectedCategoryText,
                                    ]}
                                >
                                    {category}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>

                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Available Products</Text>
                        <Text style={styles.productCount}>
                            {filteredProducts.length} products
                        </Text>
                    </View>

                    {filteredProducts.map((product) => (
                        <View key={product.id} style={styles.productCard}>
                            <View style={styles.productTopRow}>
                                <ProductVisual product={product} style={styles.dealerProductImage} />
                                <View style={styles.productInfo}>
                                <Text style={styles.productName}>{product.name}</Text>
                                <Text style={styles.productCategory}>
                                    {product.category}
                                </Text>
                                <Text style={styles.productDescription}>
                                    {product.description}
                                </Text>
                                <Text style={styles.stock}>
                                    Available stock: {product.stock}
                                </Text>

                                <View style={styles.priceRow}>
                                    <Text style={styles.dealerPrice}>
                                        ₹{product.dealerPrice.toLocaleString("en-IN")}
                                    </Text>
                                    <Text style={styles.retailPrice}>
                                        ₹{product.price.toLocaleString("en-IN")}
                                    </Text>
                                </View>
                                </View>
                            </View>

                            <TouchableOpacity
                                style={styles.addButton}
                                onPress={() => addToCart(product)}
                            >
                                <Text style={styles.addButtonText}>+ Add</Text>
                            </TouchableOpacity>
                        </View>
                    ))}

                    {filteredProducts.length === 0 && (
                        <Text style={styles.emptyText}>No products found.</Text>
                    )}

                    <TouchableOpacity
                        style={styles.cartButton}
                        onPress={() => setCartVisible(true)}
                    >
                        <Text style={styles.cartButtonText}>
                            🛒 Wholesale Cart ({cartCount})
                        </Text>
                        <Text style={styles.cartButtonText}>
                            ₹{cartTotal.toLocaleString("en-IN")}  →
                        </Text>
                    </TouchableOpacity>
                </ScrollView>
            ) : (
                <ScrollView contentContainerStyle={styles.content}>
                    <Text style={styles.sectionTitle}>Wholesale Order History</Text>

                    {orders.length === 0 ? (
                        <View style={styles.emptyOrders}>
                            <Text style={styles.emptyText}>No wholesale orders yet.</Text>
                        </View>
                    ) : (
                        orders.map((order) => (
                            <View key={order.id} style={styles.orderCard}>
                                <Text style={styles.orderId}>
                                    Order #{order.id.slice(0, 8).toUpperCase()}
                                </Text>

                                <Text style={styles.orderDate}>
                                    {formatDate(order.createdAt)}
                                </Text>

                                <Text style={styles.orderAmount}>
                                    ₹{(order.totalAmount || 0).toLocaleString("en-IN")}
                                </Text>

                                <Text style={styles.orderInfo}>
                                    {order.totalItems || order.items?.length || 0} items
                                </Text>

                                <View style={styles.orderFooter}>
                                    <Text style={styles.orderStatus}>
                                        {order.orderStatus || "Pending"}
                                    </Text>
                                    <Text style={styles.paymentStatus}>
                                        {order.paymentStatus || "Pending"}
                                    </Text>
                                </View>
                            </View>
                        ))
                    )}
                </ScrollView>
            )}

            <Modal
                visible={cartVisible}
                animationType="slide"
                onRequestClose={() => setCartVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Wholesale Cart</Text>
                        <TouchableOpacity onPress={() => setCartVisible(false)}>
                            <Text style={styles.closeButton}>✕</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView keyboardShouldPersistTaps="handled">
                        {cart.length === 0 ? (
                            <Text style={styles.emptyText}>Your cart is empty.</Text>
                        ) : (
                            cart.map((item) => (
                                <View key={item.id} style={styles.cartItem}>
                                    <View style={styles.cartItemDetails}>
                                        <Text style={styles.productName}>{item.name}</Text>
                                        <Text style={styles.productCategory}>
                                            ₹{item.dealerPrice.toLocaleString("en-IN")} each
                                        </Text>
                                    </View>

                                    <View style={styles.quantityControls}>
                                        <TouchableOpacity
                                            style={styles.quantityButton}
                                            onPress={() => changeQuantity(item.id, -1)}
                                        >
                                            <Text style={styles.quantityText}>−</Text>
                                        </TouchableOpacity>

                                        <Text style={styles.quantityValue}>
                                            {item.quantity}
                                        </Text>

                                        <TouchableOpacity
                                            style={styles.quantityButton}
                                            onPress={() => changeQuantity(item.id, 1)}
                                        >
                                            <Text style={styles.quantityText}>+</Text>
                                        </TouchableOpacity>
                                    </View>

                                    <Text style={styles.itemSubtotal}>
                                        ₹{(item.dealerPrice * item.quantity).toLocaleString("en-IN")}
                                    </Text>
                                </View>
                            ))
                        )}

                        {cart.length > 0 && (
                            <>
                                <View style={styles.totalRow}>
                                    <Text style={styles.totalLabel}>Wholesale Total</Text>
                                    <Text style={styles.totalAmount}>
                                        ₹{cartTotal.toLocaleString("en-IN")}
                                    </Text>
                                </View>

                                <Text style={styles.checkoutHeading}>Delivery Details</Text>

                                <TextInput
                                    style={styles.input}
                                    placeholder="Business phone number"
                                    keyboardType="phone-pad"
                                    maxLength={10}
                                    value={phone}
                                    onChangeText={setPhone}
                                />

                                <TextInput
                                    style={[styles.input, styles.addressInput]}
                                    placeholder="Business delivery address"
                                    multiline
                                    value={address}
                                    onChangeText={setAddress}
                                />

                                <Text style={styles.paymentInfo}>
                                    Payment Method: Cash on Delivery
                                </Text>

                                <TouchableOpacity
                                    style={[
                                        styles.placeOrderButton,
                                        placingOrder && styles.disabledButton,
                                    ]}
                                    onPress={placeDealerOrder}
                                    disabled={placingOrder}
                                >
                                    {placingOrder ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Text style={styles.placeOrderText}>
                                            Place Wholesale Order
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </>
                        )}
                    </ScrollView>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F5F8FC" },
    header: {
        paddingTop: 45,
        paddingHorizontal: 18,
        paddingBottom: 18,
        backgroundColor: "#FFFFFF",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    brand: { fontSize: 23, fontWeight: "bold", color: "#087E8B", letterSpacing: 2 },
    headerSubtitle: { fontSize: 11, color: "#6B7280", marginTop: 3 },
    greeting: { fontSize: 15, fontWeight: "bold", color: "#172B4D", marginTop: 9 },
    logoutButton: { padding: 10 },
    logoutText: { color: "#DC2626", fontWeight: "bold" },
    tabContainer: {
        flexDirection: "row",
        backgroundColor: "#FFFFFF",
        paddingHorizontal: 12,
        borderBottomWidth: 1,
        borderColor: "#E5E7EB",
    },
    tab: { flex: 1, padding: 14, alignItems: "center" },
    activeTab: { borderBottomWidth: 3, borderColor: "#087E8B" },
    tabText: { color: "#6B7280", fontWeight: "600", fontSize: 12 },
    activeTabText: { color: "#087E8B" },
    content: { padding: 16, paddingBottom: 35 },
    banner: { backgroundColor: "#087E8B", borderRadius: 14, padding: 20, marginBottom: 18 },
    bannerTitle: { color: "#FFFFFF", fontSize: 21, fontWeight: "bold" },
    bannerSubtitle: { color: "#E0F2F1", fontSize: 12, marginTop: 7 },
    search: {
        backgroundColor: "#FFFFFF",
        borderRadius: 10,
        padding: 14,
        borderWidth: 1,
        borderColor: "#E5E7EB",
        marginBottom: 15,
    },
    categories: { marginBottom: 18 },
    category: {
        paddingHorizontal: 15,
        paddingVertical: 10,
        borderRadius: 20,
        backgroundColor: "#FFFFFF",
        marginRight: 8,
        borderWidth: 1,
        borderColor: "#E5E7EB",
    },
    selectedCategory: { backgroundColor: "#087E8B", borderColor: "#087E8B" },
    categoryText: { color: "#4B5563", fontSize: 12, fontWeight: "600" },
    selectedCategoryText: { color: "#FFFFFF" },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
    },
    sectionTitle: { fontSize: 18, fontWeight: "bold", color: "#172B4D" },
    productCount: { color: "#6B7280", fontSize: 11 },
    productCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        padding: 15,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: "#E5E7EB",
    },
    productTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 },
    dealerProductImage: { width: 92, height: 108, flexShrink: 0 },
    productInfo: { flex: 1, minWidth: 0 },
    productName: { fontSize: 14, fontWeight: "bold", color: "#172B4D" },
    productCategory: { color: "#087E8B", fontSize: 11, marginTop: 5 },
    productDescription: { color: "#6B7280", fontSize: 12, marginTop: 7 },
    stock: { color: "#6B7280", fontSize: 11, marginTop: 7 },
    priceRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 9 },
    dealerPrice: { color: "#087E8B", fontSize: 17, fontWeight: "bold" },
    retailPrice: { color: "#9CA3AF", fontSize: 12, textDecorationLine: "line-through" },
    addButton: {
        backgroundColor: "#087E8B",
        borderRadius: 8,
        padding: 11,
        alignItems: "center",
    },
    addButtonText: { color: "#FFFFFF", fontWeight: "bold" },
    emptyText: { textAlign: "center", color: "#6B7280", padding: 25 },
    cartButton: {
        backgroundColor: "#087E8B",
        padding: 16,
        borderRadius: 12,
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 15,
    },
    cartButtonText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 13 },
    emptyOrders: { marginTop: 35 },
    orderCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        padding: 16,
        marginTop: 12,
        borderWidth: 1,
        borderColor: "#E5E7EB",
    },
    orderId: { fontSize: 14, fontWeight: "bold", color: "#172B4D" },
    orderDate: { color: "#6B7280", fontSize: 11, marginTop: 5 },
    orderAmount: { color: "#087E8B", fontSize: 18, fontWeight: "bold", marginTop: 12 },
    orderInfo: { color: "#6B7280", fontSize: 12, marginTop: 4 },
    orderFooter: { flexDirection: "row", gap: 10, marginTop: 12 },
    orderStatus: { color: "#B45309", fontWeight: "bold", fontSize: 12 },
    paymentStatus: { color: "#6B7280", fontSize: 12 },
    modalContainer: { flex: 1, backgroundColor: "#F5F8FC", padding: 18, paddingTop: 45 },
    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 22,
    },
    modalTitle: { fontSize: 23, fontWeight: "bold", color: "#172B4D" },
    closeButton: { fontSize: 23, color: "#DC2626", padding: 5 },
    cartItem: {
        backgroundColor: "#FFFFFF",
        padding: 14,
        borderRadius: 10,
        marginBottom: 10,
    },
    cartItemDetails: { marginBottom: 12 },
    quantityControls: { flexDirection: "row", alignItems: "center", gap: 15 },
    quantityButton: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: "#E0F2F1",
        alignItems: "center",
        justifyContent: "center",
    },
    quantityText: { color: "#087E8B", fontSize: 20, fontWeight: "bold" },
    quantityValue: { fontSize: 15, fontWeight: "bold", color: "#172B4D" },
    itemSubtotal: { color: "#087E8B", fontWeight: "bold", marginTop: 10 },
    totalRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 18,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: "#D1D5DB",
        marginTop: 10,
    },
    totalLabel: { fontSize: 15, fontWeight: "bold", color: "#172B4D" },
    totalAmount: { fontSize: 18, fontWeight: "bold", color: "#087E8B" },
    checkoutHeading: { fontSize: 18, fontWeight: "bold", color: "#172B4D", marginTop: 25, marginBottom: 12 },
    input: {
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#D1D5DB",
        borderRadius: 10,
        padding: 14,
        fontSize: 14,
        marginBottom: 12,
    },
    addressInput: { height: 95, textAlignVertical: "top" },
    paymentInfo: { color: "#087E8B", fontWeight: "bold", marginVertical: 12 },
    placeOrderButton: {
        backgroundColor: "#087E8B",
        padding: 17,
        borderRadius: 12,
        alignItems: "center",
        marginTop: 10,
        marginBottom: 30,
    },
    placeOrderText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 15 },
    disabledButton: { opacity: 0.6 },
});
