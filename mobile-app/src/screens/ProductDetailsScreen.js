import React from "react";
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    StyleSheet,
} from "react-native";
import ProductVisual from "../components/ProductVisual";

export default function ProductDetailsScreen({
                                                 product,
                                                 onBack,
                                                 onAddToCart,
                                             }) {
    if (!product) return null;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={onBack} style={styles.backButton}>
                    <Text style={styles.backText}>‹ Back</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Product Details</Text>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <ProductVisual product={product} style={styles.productImage} />

                <Text style={styles.category}>{product.category}</Text>
                <Text style={styles.name}>{product.name}</Text>
                <Text style={styles.price}>
                    ₹{Number(product.price || 0).toLocaleString("en-IN")}
                </Text>

                <Text style={styles.sectionTitle}>Description</Text>
                <Text style={styles.description}>
                    {product.description || "No description available."}
                </Text>

                <TouchableOpacity
                    style={styles.addButton}
                    activeOpacity={0.85}
                    onPress={() => onAddToCart(product)}
                >
                    <Text style={styles.addButtonText}>+ Add to Cart</Text>
                </TouchableOpacity>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F5F8FC",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 48,
        paddingHorizontal: 18,
        paddingBottom: 16,
        backgroundColor: "#FFFFFF",
        borderBottomWidth: 1,
        borderBottomColor: "#E5E7EB",
    },
    backButton: {
        paddingVertical: 8,
        paddingRight: 16,
    },
    backText: {
        color: "#087E8B",
        fontSize: 16,
        fontWeight: "700",
    },
    headerTitle: {
        color: "#172B4D",
        fontSize: 18,
        fontWeight: "800",
    },
    content: {
        padding: 20,
        paddingBottom: 40,
    },
    productImage: {
        width: "100%",
        height: 280,
        borderRadius: 18,
        marginBottom: 20,
    },
    category: {
        color: "#087E8B",
        fontSize: 12,
        fontWeight: "800",
        textTransform: "uppercase",
        marginBottom: 8,
    },
    name: {
        color: "#172B4D",
        fontSize: 24,
        lineHeight: 31,
        fontWeight: "800",
    },
    price: {
        color: "#087E8B",
        fontSize: 24,
        fontWeight: "800",
        marginTop: 12,
    },
    sectionTitle: {
        color: "#172B4D",
        fontSize: 17,
        fontWeight: "800",
        marginTop: 24,
        marginBottom: 8,
    },
    description: {
        color: "#64748B",
        fontSize: 15,
        lineHeight: 23,
    },
    addButton: {
        backgroundColor: "#087E8B",
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: "center",
        marginTop: 28,
    },
    addButtonText: {
        color: "#FFFFFF",
        fontSize: 15,
        fontWeight: "800",
    },
});