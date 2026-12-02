import React, { useState } from "react";
import { View, Text, Image, StyleSheet } from "react-native";

const META = {
  Purifiers: { icon: "💧", tint: "#E2F4F7", label: "WATER PURIFIER" },
  Dispensers: { icon: "🚰", tint: "#E8F2FF", label: "WATER DISPENSER" },
  Pumps: { icon: "⚙️", tint: "#F0EDFF", label: "RO PUMP" },
  Filters: { icon: "🧰", tint: "#EAF5EA", label: "FILTER" },
  Spares: { icon: "🔩", tint: "#FFF1E5", label: "SPARE PART" },
};

export default function ProductVisual({ product, style }) {
  const [imageFailed, setImageFailed] = useState(false);

  const meta = META[product?.category] || {
    icon: "💧",
    tint: "#EAF6F7",
    label: "WATER SOLUTION",
  };

  const source = product?.imageSource
      ? product.imageSource
      : product?.imageUrl
          ? { uri: product.imageUrl }
          : null;

  return (
      <View style={[styles.frame, { backgroundColor: meta.tint }, style]}>
        {source && !imageFailed ? (
            <Image
                source={source}
                style={styles.image}
                resizeMode="contain"
                onError={() => setImageFailed(true)}
            />
        ) : (
            <View style={styles.fallback}>
              <View style={styles.iconHalo}>
                <Text style={styles.icon}>{meta.icon}</Text>
              </View>
              <Text style={styles.label}>{meta.label}</Text>
            </View>
        )}
      </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: "hidden",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: "100%",
  },
  iconHalo: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: "rgba(255,255,255,0.78)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  icon: { fontSize: 30 },
  label: {
    color: "#35636B",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
});