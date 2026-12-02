import React, { useState } from "react";
import {
    View,
    Text,
    Image,
    TouchableOpacity,
    StyleSheet,
} from "react-native";

export default function CategoryItem({
                                         category,
                                         selectedCategory,
                                         setSelectedCategory,
                                     }) {
    const [imageFailed, setImageFailed] = useState(false);

    const selected = selectedCategory === category.name;

    const imageSource = category.imageSource
        ? category.imageSource
        : category.imageUrl
            ? { uri: category.imageUrl }
            : null;

    return (
        <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.item, selected && styles.itemSelected]}
            onPress={() => setSelectedCategory(category.name)}
            accessibilityRole="button"
            accessibilityLabel={`Shop ${category.name}`}
        >
            <View style={styles.imageContainer}>
                {imageSource && !imageFailed ? (
                    <Image
                        source={imageSource}
                        style={styles.image}
                        resizeMode="contain"
                        onError={() => setImageFailed(true)}
                    />
                ) : (
                    <Text style={styles.emoji}>
                        {category.emoji || "🛍️"}
                    </Text>
                )}
            </View>

            <Text
                style={[styles.name, selected && styles.nameSelected]}
                numberOfLines={1}
            >
                {category.name}
            </Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    item: {
        width: 92,
        minHeight: 108,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 8,
        paddingVertical: 10,
        borderRadius: 14,
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#E2EAF0",
    },

    itemSelected: {
        borderColor: "#087E8B",
        backgroundColor: "#E0F2F1",
    },

    imageContainer: {
        width: 58,
        height: 58,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        backgroundColor: "#F5F8FC",
        marginBottom: 8,
    },

    image: {
        width: "100%",
        height: "100%",
    },

    emoji: {
        fontSize: 30,
    },

    name: {
        color: "#52616B",
        fontSize: 11,
        fontWeight: "700",
        textAlign: "center",
    },

    nameSelected: {
        color: "#087E8B",
    },
});