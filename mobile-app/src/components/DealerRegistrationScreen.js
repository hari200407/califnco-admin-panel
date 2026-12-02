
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

import { registerDealer } from "../services/authService";

export default function DealerRegistrationScreen({ onBack }) {
    const [name, setName] = useState("");
    const [businessName, setBusinessName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [loading, setLoading] = useState(false);

    const handleRegistration = async () => {
        if (
            !name.trim() ||
            !businessName.trim() ||
            !email.trim() ||
            !phone.trim() ||
            !password ||
            !confirmPassword
        ) {
            Alert.alert("Missing details", "Please fill in all fields.");
            return;
        }

        if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
            Alert.alert("Invalid email", "Please enter a valid email address.");
            return;
        }

        if (!/^\d{10}$/.test(phone.trim())) {
            Alert.alert("Invalid phone", "Enter a valid 10-digit mobile number.");
            return;
        }

        if (password.length < 6) {
            Alert.alert(
                "Weak password",
                "Password must contain at least 6 characters."
            );
            return;
        }

        if (password !== confirmPassword) {
            Alert.alert("Password mismatch", "Your passwords do not match.");
            return;
        }

        try {
            setLoading(true);

            await registerDealer(
                name,
                email,
                password,
                phone,
                businessName
            );

            Alert.alert(
                "Registration submitted!",
                "Your dealer account has been created. Your application is pending admin approval. You can access wholesale purchasing after approval.",
                [
                    {
                        text: "OK",
                        onPress: onBack,
                    },
                ]
            );

        } catch (error) {
            console.error("Dealer registration error:", error);

            let message = "Unable to register. Please try again.";

            if (error.code === "auth/email-already-in-use") {
                message = "This email is already registered.";
            } else if (error.code === "auth/invalid-email") {
                message = "Please enter a valid email address.";
            } else if (error.code === "auth/weak-password") {
                message = "Please choose a stronger password.";
            } else if (error.code === "permission-denied") {
                message = "Registration permission denied. Please check Firestore rules.";
            } else if (error.message) {
                message = error.message;
            }

            Alert.alert("Registration failed", message);

        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.screen}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView
                contentContainerStyle={styles.container}
                keyboardShouldPersistTaps="handled"
            >
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={onBack}
                >
                    <Text style={styles.backText}>← Back to Login</Text>
                </TouchableOpacity>

                <View style={styles.header}>
                    <View style={styles.logo}>
                        <Text style={styles.logoText}>C</Text>
                    </View>

                    <Text style={styles.brand}>CALIFNCO</Text>

                    <Text style={styles.title}>
                        Become a Dealer
                    </Text>

                    <Text style={styles.subtitle}>
                        Register your business to access exclusive wholesale pricing.
                    </Text>
                </View>

                <View style={styles.form}>
                    <Text style={styles.sectionTitle}>
                        Business Information
                    </Text>

                    <Text style={styles.label}>Your Full Name</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter your full name"
                        value={name}
                        onChangeText={setName}
                        autoCapitalize="words"
                    />

                    <Text style={styles.label}>Business Name</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter your business name"
                        value={businessName}
                        onChangeText={setBusinessName}
                        autoCapitalize="words"
                    />

                    <Text style={styles.label}>Business Mobile Number</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="10-digit mobile number"
                        value={phone}
                        onChangeText={(value) =>
                            setPhone(value.replace(/\D/g, "").slice(0, 10))
                        }
                        keyboardType="phone-pad"
                        maxLength={10}
                    />

                    <Text style={styles.sectionTitle}>
                        Account Information
                    </Text>

                    <Text style={styles.label}>Email Address</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter your email"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                    />

                    <Text style={styles.label}>Password</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Create a password"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                    />

                    <Text style={styles.label}>Confirm Password</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry
                    />

                    <View style={styles.notice}>
                        <Text style={styles.noticeIcon}>ℹ</Text>

                        <Text style={styles.noticeText}>
                            Your application will be reviewed by the Califnco
                            admin team. Wholesale access will be enabled only
                            after approval.
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={[
                            styles.registerButton,
                            loading && styles.disabledButton,
                        ]}
                        onPress={handleRegistration}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <Text style={styles.registerButtonText}>
                                Submit Dealer Application
                            </Text>
                        )}
                    </TouchableOpacity>

                    <Text style={styles.footer}>
                        Already registered?{" "}
                        <Text style={styles.footerLink} onPress={onBack}>
                            Sign in
                        </Text>
                    </Text>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: "#F5F8FA",
    },

    container: {
        paddingHorizontal: 22,
        paddingTop: 35,
        paddingBottom: 40,
    },

    backButton: {
        marginBottom: 25,
    },

    backText: {
        color: "#087E8B",
        fontSize: 14,
        fontWeight: "600",
    },

    header: {
        alignItems: "center",
        marginBottom: 25,
    },

    logo: {
        height: 52,
        width: 52,
        backgroundColor: "#087E8B",
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 10,
    },

    logoText: {
        color: "#FFFFFF",
        fontSize: 27,
        fontWeight: "bold",
    },

    brand: {
        color: "#087E8B",
        fontSize: 15,
        fontWeight: "bold",
        letterSpacing: 2,
    },

    title: {
        color: "#172B4D",
        fontSize: 25,
        fontWeight: "bold",
        marginTop: 22,
    },

    subtitle: {
        color: "#6B7280",
        fontSize: 13,
        textAlign: "center",
        lineHeight: 20,
        marginTop: 8,
    },

    form: {
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: "#E5E7EB",
    },

    sectionTitle: {
        color: "#087E8B",
        fontSize: 14,
        fontWeight: "bold",
        marginTop: 10,
        marginBottom: 18,
    },

    label: {
        color: "#374151",
        fontSize: 12,
        fontWeight: "600",
        marginBottom: 8,
    },

    input: {
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#DCE3E8",
        borderRadius: 9,
        paddingHorizontal: 13,
        paddingVertical: 13,
        fontSize: 13,
        marginBottom: 17,
        color: "#172B4D",
    },

    notice: {
        backgroundColor: "#EAF6F7",
        borderRadius: 9,
        padding: 13,
        flexDirection: "row",
        gap: 10,
        marginTop: 5,
        marginBottom: 20,
    },

    noticeIcon: {
        color: "#087E8B",
        fontWeight: "bold",
        fontSize: 17,
    },

    noticeText: {
        flex: 1,
        color: "#42636A",
        fontSize: 11,
        lineHeight: 18,
    },

    registerButton: {
        backgroundColor: "#087E8B",
        padding: 15,
        borderRadius: 9,
        alignItems: "center",
    },

    disabledButton: {
        opacity: 0.6,
    },

    registerButtonText: {
        color: "#FFFFFF",
        fontWeight: "bold",
        fontSize: 13,
    },

    footer: {
        color: "#6B7280",
        textAlign: "center",
        fontSize: 12,
        marginTop: 20,
    },

    footerLink: {
        color: "#087E8B",
        fontWeight: "bold",
    },
});
