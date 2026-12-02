import React from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from "react-native";
import ProductVisual from "./ProductVisual";

export default function ProductCard({
                                        product,
                                        onAddToCart,
                                        quantity = 0,
                                        onIncrease,
                                        onDecrease,
                                        onViewDetails,
                                    }) {
    return (
        <View style={styles.card}>
            <TouchableOpacity
                style={styles.imageWrap}
                activeOpacity={0.85}
                onPress={() => onViewDetails?.(product)}
            >
                <ProductVisual
                    product={product}
                    style={styles.productImage}
                />

                <View style={styles.categoryPill}>
                    <Text style={styles.category}>
                        {product.category}
                    </Text>
                </View>
            </TouchableOpacity>

            <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => onViewDetails?.(product)}
            >
                <Text style={styles.name} numberOfLines={2}>
                    {product.name}
                </Text>

                <Text style={styles.description} numberOfLines={2}>
                    {product.description}
                </Text>
            </TouchableOpacity>

            <View style={styles.priceRow}>
                <Text style={styles.price}>
                    ₹{product.price.toLocaleString("en-IN")}
                </Text>

                <Text style={styles.stock}>In stock</Text>
            </View>

            {quantity > 0 ? (
                <View style={styles.quantityControls}>
                    <TouchableOpacity
                        accessibilityLabel={`Remove one ${product.name}`}
                        style={styles.quantityButton}
                        onPress={onDecrease}
                    >
                        <Text style={styles.quantityText}>−</Text>
                    </TouchableOpacity>

                    <Text style={styles.quantityValue}>
                        {quantity}
                    </Text>

                    <TouchableOpacity
                        accessibilityLabel={`Add one ${product.name}`}
                        style={styles.quantityButton}
                        onPress={onIncrease}
                    >
                        <Text style={styles.quantityText}>+</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <TouchableOpacity
                    style={styles.button}
                    onPress={() => onAddToCart(product)}
                    activeOpacity={0.85}
                >
                    <Text style={styles.buttonText}>+ Add to Cart</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        width: "48.5%",
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        padding: 10,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: "#E6EDF0",
        shadowColor: "#14343A",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 2,
    },
    imageWrap: {
        position: "relative",
        width: "100%",
        marginBottom: 11,
    },
    productImage: {
        width: "100%",
        height: 132,
        borderRadius: 12,
    },
    categoryPill: {
        position: "absolute",
        top: 8,
        left: 8,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.92)",
    },
    category: {
        fontSize: 9,
        color: "#087E8B",
        fontWeight: "800",
    },
    name: {
        fontSize: 13,
        lineHeight: 18,
        fontWeight: "700",
        color: "#172B4D",
        minHeight: 36,
    },
    description: {
        fontSize: 10.5,
        lineHeight: 15,
        color: "#718096",
        marginTop: 5,
        minHeight: 30,
    },
    priceRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 9,
    },
    price: {
        fontSize: 16,
        fontWeight: "800",
        color: "#087E8B",
    },
    stock: {
        fontSize: 9,
        color: "#6B8C83",
        fontWeight: "700",
    },
    button: {
        backgroundColor: "#087E8B",
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: "center",
        marginTop: 11,
    },
    buttonText: {
        color: "#FFFFFF",
        fontSize: 11,
        fontWeight: "800",
    },
    quantityControls: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 11,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 10,
        backgroundColor: "#E0F2F1",
    },
    quantityButton: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
    },
    quantityText: {
        color: "#087E8B",
        fontSize: 22,
        fontWeight: "800",
    },
    quantityValue: {
        color: "#172B4D",
        fontSize: 15,
        fontWeight: "800",
    },
});