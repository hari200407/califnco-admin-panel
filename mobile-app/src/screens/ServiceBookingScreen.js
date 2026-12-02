import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    StyleSheet,
    Alert,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
} from "react-native";

import {
    addDoc,
    collection,
    serverTimestamp,
} from "firebase/firestore";

import { db } from "../services/firebase";

const SERVICE_TYPES = [
    "New purifier installation",
    "Regular maintenance",
    "Purifier repair",
    "Filter replacement",
    "Water quality check",
];

export default function ServiceBookingScreen({ currentUser, onBack }) {
    const [serviceType, setServiceType] = useState(SERVICE_TYPES[0]);
    const [phone, setPhone] = useState(currentUser?.phone || "");
    const [address, setAddress] = useState(currentUser?.address || "");
    const [preferredDate, setPreferredDate] = useState("");
    const [issueDescription, setIssueDescription] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleBooking = async () => {
        if (!currentUser?.uid) {
            Alert.alert("Session expired", "Please log in again.");
            return;
        }

        if (!phone.trim() || !address.trim() || !preferredDate.trim()) {
            Alert.alert(
                "Missing details",
                "Please enter your phone number, service address and preferred date."
            );
            return;
        }

        if (!/^[0-9]{10}$/.test(phone.trim())) {
            Alert.alert(
                "Invalid phone number",
                "Enter a valid 10-digit phone number."
            );
            return;
        }

        // Validate date format and actual calendar date.
        const dateText = preferredDate.trim();
        const dateParts = dateText.split("-");

        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
            Alert.alert(
                "Invalid date",
                "Enter the date as YYYY-MM-DD, for example 2026-12-03."
            );
            return;
        }

        const [year, month, day] = dateParts.map(Number);
        const selectedDate = new Date(Date.UTC(year, month - 1, day));

        const isRealDate =
            selectedDate.getUTCFullYear() === year &&
            selectedDate.getUTCMonth() === month - 1 &&
            selectedDate.getUTCDate() === day;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const chosenDay = new Date(year, month - 1, day);
        chosenDay.setHours(0, 0, 0, 0);

        if (!isRealDate || chosenDay < today) {
            Alert.alert(
                "Invalid date",
                "Choose a valid date today or later."
            );
            return;
        }

        setSubmitting(true);

        try {
            const booking = {
                customerId: currentUser.uid,
                customerName: currentUser.name || "Customer",
                customerEmail: currentUser.email || "",
                phone: phone.trim(),
                address: address.trim(),
                serviceType,
                preferredDate: dateText,
                issueDescription: issueDescription.trim(),
                serviceStatus: "Pending",
                createdAt: serverTimestamp(),
            };

            const bookingRef = await addDoc(
                collection(db, "serviceBookings"),
                booking
            );

            Alert.alert(
                "Service request submitted",
                `Your booking ID is ${bookingRef.id}. Our team will review your request.`,
                [
                    {
                        text: "OK",
                        onPress: onBack,
                    },
                ]
            );
        } catch (error) {
            console.error("Service booking error:", error);

            Alert.alert(
                "Booking failed",
                error.message || "Unable to submit your service request."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={onBack}
                >
                    <Text style={styles.backText}>‹ Back to shop</Text>
                </TouchableOpacity>

                <Text style={styles.brand}>CALIFNCO CARE</Text>

                <Text style={styles.title}>Book a Service</Text>

                <Text style={styles.subtitle}>
                    Tell us what you need. Our service team will review your request.
                </Text>

                <Text style={styles.label}>Select service</Text>

                {SERVICE_TYPES.map((item) => {
                    const selected = serviceType === item;

                    return (
                        <TouchableOpacity
                            key={item}
                            style={[
                                styles.serviceOption,
                                selected && styles.serviceOptionSelected,
                            ]}
                            onPress={() => setServiceType(item)}
                            activeOpacity={0.8}
                        >
                            <View
                                style={[
                                    styles.radio,
                                    selected && styles.radioSelected,
                                ]}
                            >
                                {selected && <View style={styles.radioInner} />}
                            </View>

                            <Text
                                style={[
                                    styles.serviceOptionText,
                                    selected && styles.selectedText,
                                ]}
                            >
                                {item}
                            </Text>
                        </TouchableOpacity>
                    );
                })}

                <Text style={styles.label}>Phone number</Text>

                <TextInput
                    style={styles.input}
                    placeholder="10-digit mobile number"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={phone}
                    onChangeText={setPhone}
                />

                <Text style={styles.label}>Service address</Text>

                <TextInput
                    style={[styles.input, styles.multiline]}
                    placeholder="Enter complete address"
                    value={address}
                    onChangeText={setAddress}
                    multiline
                    numberOfLines={3}
                />

                <Text style={styles.label}>Preferred date</Text>

                <TextInput
                    style={styles.input}
                    placeholder="YYYY-MM-DD (e.g. 2026-12-03)"
                    value={preferredDate}
                    onChangeText={setPreferredDate}
                    autoCapitalize="none"
                />

                <Text style={styles.label}>
                    Describe the issue (optional)
                </Text>

                <TextInput
                    style={[styles.input, styles.description]}
                    placeholder="Tell us about the purifier or the issue..."
                    value={issueDescription}
                    onChangeText={setIssueDescription}
                    multiline
                    numberOfLines={4}
                />

                <View style={styles.note}>
                    <Text style={styles.noteText}>
                        Your request will be submitted as Pending. The service
                        team will update its status after reviewing it.
                    </Text>
                </View>

                <TouchableOpacity
                    style={[
                        styles.submitButton,
                        submitting && styles.disabled,
                    ]}
                    onPress={handleBooking}
                    disabled={submitting}
                >
                    {submitting ? (
                        <ActivityIndicator color="#FFFFFF" />
                    ) : (
                        <Text style={styles.submitText}>
                            Submit Service Request
                        </Text>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F3F7FA",
    },
    content: {
        paddingHorizontal: 22,
        paddingTop: 30,
        paddingBottom: 48,
    },
    backButton: {
        alignSelf: "flex-start",
        marginBottom: 26,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 20,
        backgroundColor: "#E4F3F3",
    },
    backText: {
        color: "#087E8B",
        fontSize: 14,
        fontWeight: "700",
    },
    brand: {
        color: "#087E8B",
        fontSize: 12,
        fontWeight: "800",
        letterSpacing: 2,
    },
    title: {
        color: "#172B4D",
        fontSize: 30,
        fontWeight: "800",
        letterSpacing: -0.5,
        marginTop: 12,
    },
    subtitle: {
        color: "#6B7280",
        fontSize: 14,
        lineHeight: 21,
        marginTop: 9,
        marginBottom: 20,
    },
    label: {
        color: "#172B4D",
        fontSize: 14,
        fontWeight: "800",
        marginBottom: 10,
        marginTop: 20,
    },
    serviceOption: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#E5E7EB",
        borderRadius: 15,
        paddingVertical: 16,
        paddingHorizontal: 15,
        marginBottom: 10,
        shadowColor: "#102A43",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 1,
    },
    serviceOptionSelected: {
        borderColor: "#087E8B",
        backgroundColor: "#EAF7F7",
    },
    radio: {
        width: 19,
        height: 19,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: "#9CA3AF",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 11,
    },
    radioSelected: {
        borderColor: "#087E8B",
    },
    radioInner: {
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: "#087E8B",
    },
    serviceOptionText: {
        color: "#475569",
        fontSize: 12,
        flex: 1,
    },
    selectedText: {
        color: "#087E8B",
        fontWeight: "700",
    },
    input: {
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#D8E2EA",
        borderRadius: 13,
        paddingHorizontal: 15,
        paddingVertical: 15,
        fontSize: 14,
        color: "#172B4D",
        shadowColor: "#102A43",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
        elevation: 1,
    },
    multiline: {
        minHeight: 82,
        textAlignVertical: "top",
    },
    description: {
        minHeight: 100,
        textAlignVertical: "top",
    },
    note: {
        backgroundColor: "#EAF5F5",
        borderRadius: 14,
        padding: 16,
        marginTop: 22,
        borderWidth: 1,
        borderColor: "#D5EEEE",
    },
    noteText: {
        color: "#28656A",
        fontSize: 11,
        lineHeight: 17,
    },
    submitButton: {
        backgroundColor: "#087E8B",
        borderRadius: 14,
        paddingVertical: 18,
        paddingHorizontal: 20,
        alignItems: "center",
        marginTop: 22,
        shadowColor: "#087E8B",
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.18,
        shadowRadius: 9,
        elevation: 4,
    },
    disabled: {
        opacity: 0.6,
    },
    submitText: {
        color: "#FFFFFF",
        fontSize: 14,
        fontWeight: "800",
    },
});