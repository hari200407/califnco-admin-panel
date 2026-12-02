import React, { useState, useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ProductDetailsScreen from "./ProductDetailsScreen";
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
    serverTimestamp,
    query,
    where,
    onSnapshot,
} from "firebase/firestore";

import { db } from "../services/firebase";
import products from "../data/products";

import ProductCard from "../components/ProductCard";
import CategoryItem from "../components/CategoryItem";
import ServiceBookingScreen from "./ServiceBookingScreen";

const categories = [
    { name: "All", emoji: "🛍️" },
    { name: "Purifiers", emoji: "💧" },
    { name: "Dispensers", emoji: "🚰" },
    { name: "Pumps", emoji: "⚙️" },
    { name: "Filters", emoji: "🔧" },
    { name: "Spares", emoji: "🔩" },
];

const categoriesWithImages = categories.map((category) => {
    const matchingProduct =
        category.name === "All"
            ? products.find((product) => product.imageSource || product.imageUrl)
            : products.find(
                (product) =>
                    product.category === category.name &&
                    (product.imageSource || product.imageUrl)
            );

    return {
        ...category,
        imageSource: matchingProduct?.imageSource,
        imageUrl: matchingProduct?.imageUrl,
    };
});

export default function CustomerHomeScreen({ currentUser, onLogout }) {
    const [search, setSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");

    const [cart, setCart] = useState([]);
    const [cartLoaded, setCartLoaded] = useState(false);
    const [showOrders, setShowOrders] = useState(false);
    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const [scrollContentHeight, setScrollContentHeight] = useState(0);
    const [scrollViewportHeight, setScrollViewportHeight] = useState(0);
    const [scrollOffsetY, setScrollOffsetY] = useState(0);
    const scrollRef = useRef(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [cartVisible, setCartVisible] = useState(false);

    const [phone, setPhone] = useState("");
    const [address, setAddress] = useState("");
    const [serviceScreenVisible, setServiceScreenVisible] = useState(false);

    const [placingOrder, setPlacingOrder] = useState(false);
    const [customerOrders, setCustomerOrders] = useState([]);
    const [ordersLoading, setOrdersLoading] = useState(true);

    useEffect(() => {
        const remaining =
            scrollContentHeight - (scrollOffsetY + scrollViewportHeight);

        setShowScrollToBottom(
            scrollContentHeight > scrollViewportHeight + 24 && remaining > 36
        );
    }, [scrollContentHeight, scrollViewportHeight, scrollOffsetY]);

    // Restore each customer's cart after login and save changes locally.
    useEffect(() => {
        let active = true;
        setCartLoaded(false);

        if (!currentUser?.uid) {
            setCart([]);
            setCartLoaded(true);
            return () => {
                active = false;
            };
        }

        const key = `califnco-cart-${currentUser.uid}`;

        AsyncStorage.getItem(key)
            .then((stored) => {
                if (active) setCart(stored ? JSON.parse(stored) : []);
            })
            .catch((error) => console.warn("Could not restore cart:", error))
            .finally(() => {
                if (active) setCartLoaded(true);
            });

        return () => {
            active = false;
        };
    }, [currentUser?.uid]);

    useEffect(() => {
        if (!currentUser?.uid || !cartLoaded) return;

        AsyncStorage.setItem(
            `califnco-cart-${currentUser.uid}`,
            JSON.stringify(cart)
        ).catch((error) => console.warn("Could not save cart:", error));
    }, [cart, cartLoaded, currentUser?.uid]);

    // Live customer order history.
    useEffect(() => {
        if (!currentUser?.uid) {
            setCustomerOrders([]);
            setOrdersLoading(false);
            return;
        }

        const ordersQuery = query(
            collection(db, "orders"),
            where("customerId", "==", currentUser.uid)
        );

        const unsubscribe = onSnapshot(
            ordersQuery,
            (snapshot) => {
                const orders = snapshot.docs.map((orderDoc) => ({
                    id: orderDoc.id,
                    ...orderDoc.data(),
                }));

                orders.sort((a, b) => {
                    const aTime = a.createdAt?.toMillis?.() || 0;
                    const bTime = b.createdAt?.toMillis?.() || 0;
                    return bTime - aTime;
                });

                setCustomerOrders(orders);
                setOrdersLoading(false);
            },
            (error) => {
                console.error("Customer order history error:", error);
                setOrdersLoading(false);
            }
        );

        return unsubscribe;
    }, [currentUser?.uid]);

    // Filter products.
    const filteredProducts = products.filter((product) => {
        const matchesCategory =
            selectedCategory === "All" ||
            product.category === selectedCategory;

        const matchesSearch = product.name
            .toLowerCase()
            .includes(search.toLowerCase());

        return matchesCategory && matchesSearch;
    });

    // Cart total.
    const cartCount = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

    const cartTotal = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    // Add product to cart.
    const handleAddToCart = (product) => {
        setCart((previousCart) => {
            const existingProduct = previousCart.find(
                (item) => item.id === product.id
            );

            if (existingProduct) {
                return previousCart.map((item) =>
                    item.id === product.id
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            }

            return [...previousCart, { ...product, quantity: 1 }];
        });
    };

    // Increase quantity.
    const increaseQuantity = (productId) => {
        setCart((previousCart) =>
            previousCart.map((item) =>
                item.id === productId
                    ? { ...item, quantity: item.quantity + 1 }
                    : item
            )
        );
    };

    // Decrease quantity; remove item when quantity reaches zero.
    const decreaseQuantity = (productId) => {
        setCart((previousCart) =>
            previousCart
                .map((item) =>
                    item.id === productId
                        ? { ...item, quantity: item.quantity - 1 }
                        : item
                )
                .filter((item) => item.quantity > 0)
        );
    };

    // Place order in Firestore.
    const handlePlaceOrder = async () => {
        if (cart.length === 0) {
            Alert.alert("Empty Cart", "Please add products before checkout.");
            return;
        }

        if (!phone.trim() || !address.trim()) {
            Alert.alert(
                "Missing Details",
                "Please enter your phone number and delivery address."
            );
            return;
        }

        if (!currentUser?.uid) {
            Alert.alert(
                "Session Error",
                "Please log in again before placing your order."
            );
            return;
        }

        if (!/^[0-9]{10}$/.test(phone.trim())) {
            Alert.alert(
                "Invalid Phone Number",
                "Please enter a valid 10-digit phone number."
            );
            return;
        }

        setPlacingOrder(true);

        try {
            const customerName =
                currentUser.name ||
                currentUser.fullName ||
                currentUser.displayName ||
                currentUser.email?.split("@")[0] ||
                "Customer";

            const customerEmail = currentUser.email || "";

            const orderData = {
                customerId: currentUser.uid,
                customerName,
                customerEmail,
                phone: phone.trim(),
                deliveryAddress: address.trim(),

                items: cart.map((item) => ({
                    productId: item.id,
                    productName: item.name,
                    category: item.category,
                    price: item.price,
                    quantity: item.quantity,
                    subtotal: item.price * item.quantity,
                })),

                totalAmount: cartTotal,
                totalItems: cartCount,
                orderStatus: "Pending",
                paymentStatus: "Pending",
                paymentMethod: "Cash on Delivery",
                orderType: "Customer",
                createdAt: serverTimestamp(),
            };

            const orderRef = await addDoc(
                collection(db, "orders"),
                orderData
            );

            setCart([]);
            setPhone("");
            setAddress("");
            setCartVisible(false);

            Alert.alert(
                "Order Placed Successfully!",
                `Your order ID is:\n${orderRef.id}\n\nTotal: ₹${cartTotal.toLocaleString(
                    "en-IN"
                )}`
            );
        } catch (error) {
            console.error("Order placement error:", error);

            Alert.alert(
                "Order Failed",
                error.message || "Unable to place your order. Please try again."
            );
        } finally {
            setPlacingOrder(false);
        }
    };

    if (serviceScreenVisible) {
        return (
            <ServiceBookingScreen
                currentUser={currentUser}
                onBack={() => setServiceScreenVisible(false)}
            />
        );
    }

    if (selectedProduct) {
        return (
            <ProductDetailsScreen
                product={selectedProduct}
                onBack={() => setSelectedProduct(null)}
                onAddToCart={(product) => {
                    handleAddToCart(product);
                    setSelectedProduct(null);
                }}
            />
        );
    }

    if (showOrders) {
        return (
            <View style={styles.container}>
                <View style={styles.ordersPageHeader}>
                    <TouchableOpacity
                        onPress={() => setShowOrders(false)}
                        style={styles.ordersBackButton}
                    >
                        <Text style={styles.ordersBackText}>‹ Back to shop</Text>
                    </TouchableOpacity>

                    <Text style={styles.ordersPageTitle}>My Orders</Text>
                </View>

                <ScrollView
                    contentContainerStyle={styles.ordersPageContent}
                    showsVerticalScrollIndicator={false}
                >
                    {ordersLoading ? (
                        <ActivityIndicator
                            color="#087E8B"
                            style={styles.ordersLoading}
                        />
                    ) : customerOrders.length === 0 ? (
                        <Text style={styles.orderEmptyText}>
                            Your orders will appear here after checkout.
                        </Text>
                    ) : (
                        customerOrders.map((order) => (
                            <View key={order.id} style={styles.customerOrderCard}>
                                <View style={styles.customerOrderTop}>
                                    <Text
                                        style={styles.customerOrderId}
                                        numberOfLines={1}
                                    >
                                        Order #{order.id.slice(-8).toUpperCase()}
                                    </Text>

                                    <View style={styles.statusPill}>
                                        <Text style={styles.statusPillText}>
                                            {order.orderStatus || "Pending"}
                                        </Text>
                                    </View>
                                </View>

                                <Text style={styles.customerOrderMeta}>
                                    {order.totalItems ||
                                        order.items?.reduce(
                                            (sum, item) =>
                                                sum + (item.quantity || 0),
                                            0
                                        ) ||
                                        0}{" "}
                                    item(s)
                                    {order.createdAt?.toDate
                                        ? `  ·  ${order.createdAt
                                            .toDate()
                                            .toLocaleDateString()}`
                                        : ""}
                                </Text>

                                <Text style={styles.customerOrderAmount}>
                                    ₹
                                    {Number(
                                        order.totalAmount || 0
                                    ).toLocaleString("en-IN")}
                                </Text>

                                <Text style={styles.customerOrderMeta}>
                                    Payment: {order.paymentStatus || "Pending"} ·{" "}
                                    {order.paymentMethod || "Cash on Delivery"}
                                </Text>
                            </View>
                        ))
                    )}
                </ScrollView>
            </View>
        );
    }
    return (
        <View style={styles.container}>
            <ScrollView
                ref={scrollRef}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                scrollEventThrottle={16}
                onLayout={(event) =>
                    setScrollViewportHeight(event.nativeEvent.layout.height)
                }
                onContentSizeChange={(contentWidth, contentHeight) =>
                    setScrollContentHeight(contentHeight)
                }
                onScroll={(event) =>
                    setScrollOffsetY(event.nativeEvent.contentOffset.y)
                }
            >
                {/* HEADER */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.brand}>CALIFNCO</Text>

                        <Text style={styles.greeting}>
                            Hello, {currentUser.name} 👋
                        </Text>

                        <Text style={styles.location}>
                            Find the right water solution for you
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={styles.headerOrdersButton}
                        onPress={() => setShowOrders(true)}
                    >
                        <Text style={styles.headerOrdersText}>My Orders</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.profileButton}
                        onPress={() =>
                            Alert.alert("My Account", currentUser.email)
                        }
                    >
                        <Text style={styles.profileEmoji}>👤</Text>
                    </TouchableOpacity>
                </View>

                {/* SEARCH */}
                <TextInput
                    style={styles.search}
                    placeholder="Search purifiers, filters, pumps..."
                    value={search}
                    onChangeText={setSearch}
                />

                {/* PROMOTIONAL BANNER */}
                <View style={styles.banner}>
                    <Text style={styles.bannerLabel}>
                        PURE WATER. BETTER LIVING.
                    </Text>

                    <Text style={styles.bannerTitle}>
                        Discover your perfect
                        {"\n"}water purifier
                    </Text>

                    <Text style={styles.bannerSubtitle}>
                        Explore our water purification solutions.
                    </Text>
                </View>

                <TouchableOpacity
                    style={{
                        backgroundColor: "#FFFFFF",
                        padding: 17,
                        borderRadius: 12,
                        marginBottom: 22,
                        borderWidth: 1,
                        borderColor: "#087E8B",
                    }}
                    onPress={() => setServiceScreenVisible(true)}
                >
                    <Text
                        style={{
                            color: "#087E8B",
                            fontSize: 15,
                            fontWeight: "bold",
                        }}
                    >
                        🔧 Book a Purifier Service →
                    </Text>

                    <Text
                        style={{
                            color: "#6B7280",
                            fontSize: 11,
                            marginTop: 5,
                        }}
                    >
                        Installation, maintenance, repair and filter replacement
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.ordersShortcut}
                    onPress={() => setShowOrders(true)}
                >
                    <Text style={styles.ordersShortcutText}>
                        📦 My Orders ({customerOrders.length})
                    </Text>
                    <Text style={styles.ordersShortcutArrow}>›</Text>
                </TouchableOpacity>

                {/* CATEGORIES */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Shop by Category</Text>
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.categoryList}
                >
                    {categoriesWithImages.map((category) => (
                        <CategoryItem
                            key={category.name}
                            category={category}
                            selectedCategory={selectedCategory}
                            setSelectedCategory={setSelectedCategory}
                        />
                    ))}
                </ScrollView>

                {/* PRODUCTS */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Featured Products</Text>

                    <Text style={styles.productCount}>
                        {filteredProducts.length} products
                    </Text>
                </View>

                {filteredProducts.length === 0 ? (
                    <Text style={styles.emptyText}>No products found.</Text>
                ) : (
                    <View style={styles.productList}>
                        {filteredProducts.map((product) => (
                            <ProductCard
                                key={product.id}
                                product={product}
                                quantity={
                                    cart.find((item) => item.id === product.id)
                                        ?.quantity || 0
                                }
                                onViewDetails={setSelectedProduct}
                                onAddToCart={handleAddToCart}
                                onIncrease={() => increaseQuantity(product.id)}
                                onDecrease={() => decreaseQuantity(product.id)}
                            />
                        ))}
                    </View>
                )}

                {/* CART SUMMARY */}
                <TouchableOpacity
                    style={styles.cartSummary}
                    onPress={() => setCartVisible(true)}
                >
                    <Text style={styles.cartText}>
                        🛒 Cart ({cartCount} items)
                    </Text>

                    <Text style={styles.cartText}>
                        ₹{cartTotal.toLocaleString("en-IN")} →
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.logoutButton}
                    onPress={onLogout}
                >
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
            </ScrollView>

            {showScrollToBottom && (
                <TouchableOpacity
                    style={styles.scrollToBottomButton}
                    onPress={() =>
                        scrollRef.current?.scrollToEnd({ animated: true })
                    }
                    activeOpacity={0.85}
                >
                    <Text style={styles.scrollToBottomText}>⌄</Text>
                </TouchableOpacity>
            )}

            {/* CART MODAL */}
            <Modal
                visible={cartVisible}
                animationType="slide"
                onRequestClose={() => setCartVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Your Cart</Text>

                        <TouchableOpacity
                            onPress={() => setCartVisible(false)}
                        >
                            <Text style={styles.closeButton}>✕</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false}>
                        {cart.length === 0 ? (
                            <Text style={styles.emptyCart}>
                                Your cart is empty.
                            </Text>
                        ) : (
                            <>
                                {cart.map((item) => (
                                    <View
                                        key={item.id}
                                        style={styles.cartItem}
                                    >
                                        <View style={styles.cartItemDetails}>
                                            <Text style={styles.cartItemName}>
                                                {item.name}
                                            </Text>

                                            <Text style={styles.cartItemPrice}>
                                                ₹
                                                {item.price.toLocaleString(
                                                    "en-IN"
                                                )}{" "}
                                                each
                                            </Text>
                                        </View>

                                        <View style={styles.quantityControls}>
                                            <TouchableOpacity
                                                style={styles.quantityButton}
                                                onPress={() =>
                                                    decreaseQuantity(item.id)
                                                }
                                            >
                                                <Text style={styles.quantityText}>
                                                    −
                                                </Text>
                                            </TouchableOpacity>

                                            <Text style={styles.quantityValue}>
                                                {item.quantity}
                                            </Text>

                                            <TouchableOpacity
                                                style={styles.quantityButton}
                                                onPress={() =>
                                                    increaseQuantity(item.id)
                                                }
                                            >
                                                <Text style={styles.quantityText}>
                                                    +
                                                </Text>
                                            </TouchableOpacity>
                                        </View>

                                        <Text style={styles.itemSubtotal}>
                                            ₹
                                            {(
                                                item.price * item.quantity
                                            ).toLocaleString("en-IN")}
                                        </Text>
                                    </View>
                                ))}

                                <View style={styles.totalContainer}>
                                    <Text style={styles.totalLabel}>Total</Text>
                                    <Text style={styles.totalAmount}>
                                        ₹{cartTotal.toLocaleString("en-IN")}
                                    </Text>
                                </View>

                                <Text style={styles.checkoutHeading}>
                                    Delivery Details
                                </Text>

                                <TextInput
                                    style={styles.checkoutInput}
                                    placeholder="10-digit phone number"
                                    keyboardType="phone-pad"
                                    maxLength={10}
                                    value={phone}
                                    onChangeText={setPhone}
                                />

                                <TextInput
                                    style={[
                                        styles.checkoutInput,
                                        styles.addressInput,
                                    ]}
                                    placeholder="Delivery address"
                                    value={address}
                                    onChangeText={setAddress}
                                    multiline
                                />

                                <Text style={styles.paymentInfo}>
                                    Payment: Cash on Delivery
                                </Text>

                                <TouchableOpacity
                                    style={[
                                        styles.placeOrderButton,
                                        placingOrder && styles.disabledButton,
                                    ]}
                                    onPress={handlePlaceOrder}
                                    disabled={placingOrder}
                                >
                                    {placingOrder ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Text style={styles.placeOrderText}>
                                            Place Order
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
    container: {
        flex: 1,
        backgroundColor: "#F5F8FC",
    },

    scrollContent: {
        paddingHorizontal: 20,
        paddingTop: 42,
        paddingBottom: 110,
    },

    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 24,
        gap: 8,
    },

    brand: {
        fontSize: 24,
        fontWeight: "800",
        color: "#087E8B",
        letterSpacing: 2.2,
    },

    greeting: {
        fontSize: 17,
        fontWeight: "bold",
        color: "#172B4D",
        marginTop: 12,
    },

    location: {
        fontSize: 11,
        color: "#6B7280",
        marginTop: 5,
    },

    headerOrdersButton: {
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: "#E0F2F1",
        marginLeft: 10,
    },

    headerOrdersText: {
        color: "#087E8B",
        fontSize: 12,
        fontWeight: "800",
    },

    ordersShortcut: {
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        padding: 15,
        marginBottom: 20,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderWidth: 1,
        borderColor: "#D9E8EA",
    },

    ordersShortcutText: {
        color: "#087E8B",
        fontSize: 14,
        fontWeight: "800",
    },

    ordersShortcutArrow: {
        color: "#087E8B",
        fontSize: 24,
        fontWeight: "700",
    },

    ordersPageHeader: {
        paddingTop: 48,
        paddingHorizontal: 18,
        paddingBottom: 14,
        backgroundColor: "#FFFFFF",
        borderBottomWidth: 1,
        borderBottomColor: "#E5E7EB",
    },

    ordersBackButton: {
        alignSelf: "flex-start",
        paddingVertical: 8,
        paddingRight: 12,
    },

    ordersBackText: {
        color: "#087E8B",
        fontSize: 14,
        fontWeight: "700",
    },

    ordersPageTitle: {
        color: "#172B4D",
        fontSize: 24,
        fontWeight: "800",
        marginTop: 6,
    },

    ordersPageContent: {
        padding: 18,
        paddingBottom: 35,
    },

    scrollToBottomButton: {
        position: "absolute",
        right: 20,
        bottom: 94,
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: "#087E8B",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#FFFFFF",
        shadowColor: "#102A43",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 7,
    },

    scrollToBottomText: {
        color: "#FFFFFF",
        fontSize: 28,
        fontWeight: "800",
        marginTop: -4,
    },

    profileButton: {
        width: 45,
        height: 45,
        backgroundColor: "#E0F2F1",
        borderRadius: 25,
        alignItems: "center",
        justifyContent: "center",
    },

    profileEmoji: {
        fontSize: 23,
    },

    search: {
        backgroundColor: "#FFFFFF",
        borderRadius: 15,
        paddingHorizontal: 17,
        paddingVertical: 15,
        borderWidth: 1,
        borderColor: "#E2EAF0",
        fontSize: 14,
        marginBottom: 22,
        color: "#172B4D",
        shadowColor: "#102A43",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
        elevation: 2,
    },

    banner: {
        backgroundColor: "#075F68",
        padding: 24,
        borderRadius: 22,
        marginBottom: 24,
        shadowColor: "#075F68",
        shadowOffset: { width: 0, height: 7 },
        shadowOpacity: 0.16,
        shadowRadius: 12,
        elevation: 5,
    },

    bannerLabel: {
        fontSize: 10,
        color: "#B8E9E8",
        fontWeight: "bold",
        letterSpacing: 1.5,
    },

    bannerTitle: {
        fontSize: 25,
        fontWeight: "800",
        color: "#FFFFFF",
        marginTop: 13,
        lineHeight: 33,
        letterSpacing: -0.3,
    },

    bannerSubtitle: {
        fontSize: 12,
        color: "#E0F2F1",
        marginTop: 10,
    },

    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 14,
        marginTop: 5,
    },

    sectionTitle: {
        fontSize: 18,
        fontWeight: "bold",
        color: "#172B4D",
    },

    categoryList: {
        gap: 10,
        paddingBottom: 22,
    },

    productCount: {
        fontSize: 11,
        color: "#6B7280",
    },

    productList: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
    },

    ordersLoading: {
        marginVertical: 18,
    },

    orderEmptyText: {
        color: "#6B7280",
        fontSize: 13,
        padding: 16,
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        marginBottom: 20,
    },

    customerOrderCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        padding: 15,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: "#E5E7EB",
    },

    customerOrderTop: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 10,
    },

    customerOrderId: {
        color: "#172B4D",
        fontSize: 13,
        fontWeight: "bold",
        flex: 1,
    },

    statusPill: {
        backgroundColor: "#E0F2F1",
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },

    statusPillText: {
        color: "#087E8B",
        fontSize: 11,
        fontWeight: "bold",
    },

    customerOrderMeta: {
        color: "#6B7280",
        fontSize: 11,
        marginTop: 7,
    },

    customerOrderAmount: {
        color: "#087E8B",
        fontSize: 17,
        fontWeight: "bold",
        marginTop: 10,
    },

    emptyText: {
        textAlign: "center",
        color: "#6B7280",
        padding: 30,
    },

    cartSummary: {
        backgroundColor: "#087E8B",
        paddingVertical: 18,
        paddingHorizontal: 19,
        borderRadius: 16,
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 15,
    },

    cartText: {
        color: "#FFFFFF",
        fontWeight: "bold",
        fontSize: 14,
    },

    logoutButton: {
        alignItems: "center",
        padding: 15,
        marginTop: 15,
    },

    logoutText: {
        color: "#DC2626",
        fontWeight: "bold",
    },

    // Cart modal styles.
    modalContainer: {
        flex: 1,
        backgroundColor: "#F5F8FC",
        padding: 20,
        paddingTop: 45,
    },

    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 25,
    },

    modalTitle: {
        fontSize: 24,
        fontWeight: "bold",
        color: "#172B4D",
    },

    closeButton: {
        fontSize: 24,
        color: "#DC2626",
        padding: 5,
    },

    emptyCart: {
        textAlign: "center",
        color: "#6B7280",
        marginTop: 60,
        fontSize: 16,
    },

    cartItem: {
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: "#E5E7EB",
    },

    cartItemDetails: {
        marginBottom: 12,
    },

    cartItemName: {
        fontSize: 14,
        fontWeight: "bold",
        color: "#172B4D",
    },

    cartItemPrice: {
        fontSize: 12,
        color: "#6B7280",
        marginTop: 5,
    },

    quantityControls: {
        flexDirection: "row",
        alignItems: "center",
        gap: 15,
    },

    quantityButton: {
        width: 32,
        height: 32,
        backgroundColor: "#E0F2F1",
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
    },

    quantityText: {
        color: "#087E8B",
        fontSize: 20,
        fontWeight: "bold",
    },

    quantityValue: {
        fontSize: 15,
        fontWeight: "bold",
        color: "#172B4D",
    },

    itemSubtotal: {
        fontSize: 14,
        fontWeight: "bold",
        color: "#087E8B",
        marginTop: 10,
    },

    totalContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 20,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: "#D1D5DB",
        marginTop: 10,
    },

    totalLabel: {
        fontSize: 16,
        fontWeight: "bold",
        color: "#172B4D",
    },

    totalAmount: {
        fontSize: 18,
        fontWeight: "bold",
        color: "#087E8B",
    },

    checkoutHeading: {
        fontSize: 18,
        fontWeight: "bold",
        color: "#172B4D",
        marginTop: 25,
        marginBottom: 12,
    },

    checkoutInput: {
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#D1D5DB",
        borderRadius: 10,
        padding: 14,
        fontSize: 14,
        marginBottom: 12,
    },

    addressInput: {
        height: 100,
        textAlignVertical: "top",
    },

    paymentInfo: {
        fontSize: 13,
        color: "#087E8B",
        fontWeight: "bold",
        marginVertical: 12,
    },

    placeOrderButton: {
        backgroundColor: "#087E8B",
        padding: 17,
        borderRadius: 12,
        alignItems: "center",
        marginTop: 10,
        marginBottom: 30,
    },

    disabledButton: {
        opacity: 0.6,
    },

    placeOrderText: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "bold",
    },
});