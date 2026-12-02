
import React, { useState, useEffect } from "react";

import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";

import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "./services/firebase";

import {
  registerCustomer,
  loginUser,
  logoutUser,
} from "./services/authService";

import CustomerHomeScreen from "./screens/CustomerHomeScreen";
import DealerHomeScreen from "./screens/DealerHomeScreen";
import DealerRegistrationScreen from "./components/DealerRegistrationScreen";

export default function App() {
  const [isLogin, setIsLogin] = useState(true);
  const [showDealerRegistration, setShowDealerRegistration] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // PERSISTENT AUTHENTICATION
  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (!firebaseUser) {
          if (active) setCurrentUser(null);
          return;
        }

        const userRef = doc(db, "users", firebaseUser.uid);
        const userSnapshot = await getDoc(userRef);

        // Ignore an old profile request if the user logged out or changed accounts.
        if (!active || auth.currentUser?.uid !== firebaseUser.uid) return;

        if (userSnapshot.exists()) {
          const userData = userSnapshot.data();

          setCurrentUser({
            ...userData,
            uid: firebaseUser.uid,
            name:
                userData.name ||
                firebaseUser.displayName ||
                firebaseUser.email?.split("@")[0] ||
                "User",
            email: userData.email || firebaseUser.email || "",
            role: userData.role || "customer",
          });
        } else {
          setCurrentUser(null);
          await signOut(auth);
        }
      } catch (error) {
        console.log("Auth state error:", error);
        if (active) setCurrentUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  // CUSTOMER REGISTRATION
  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert("Error", "Please fill all fields");
      return;
    }

    if (password.length < 6) {
      Alert.alert(
          "Error",
          "Password must contain at least 6 characters"
      );
      return;
    }

    try {
      setLoading(true);

      await registerCustomer(name, email, password);

      setName("");
      setEmail("");
      setPassword("");

      Alert.alert(
          "Success",
          "Customer account created!"
      );
    } catch (error) {
      console.log("Registration error:", error);

      Alert.alert(
          "Registration Failed",
          error.message
      );
    } finally {
      setLoading(false);
    }
  };

  // CUSTOMER / DEALER LOGIN
  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert("Error", "Enter email and password");
      return;
    }

    try {
      setLoading(true);

      await loginUser(email, password);

      setPassword("");
    } catch (error) {
      console.log("Login error:", error);

      Alert.alert(
          "Login Failed",
          error.message
      );
    } finally {
      setLoading(false);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    try {
      await logoutUser();

      setCurrentUser(null);
      setPassword("");
      setEmail("");
      setName("");
      setIsLogin(true);
      setShowDealerRegistration(false);
    } catch (error) {
      console.log("Logout error:", error);
      Alert.alert("Logout Failed", error.message);
    }
  };

  // AUTHENTICATION LOADING
  if (authLoading) {
    return (
        <View style={styles.container}>
          <ActivityIndicator
              size="large"
              color="#087E8B"
          />

          <Text style={styles.loadingText}>
            Loading Califnco...
          </Text>
        </View>
    );
  }

  // DEALER REGISTRATION
  if (!currentUser && showDealerRegistration) {
    return (
        <DealerRegistrationScreen
            onBack={() => {
              setShowDealerRegistration(false);
              setIsLogin(true);
              setEmail("");
              setPassword("");
            }}
        />
    );
  }

  // CUSTOMER DASHBOARD
  if (currentUser?.role === "customer") {
    return (
        <CustomerHomeScreen
            currentUser={currentUser}
            onLogout={handleLogout}
        />
    );
  }

  // DEALER ACCOUNT ROUTING
  if (currentUser?.role === "dealer") {
    const approvalStatus = currentUser.approvalStatus;

    // PENDING DEALER
    if (approvalStatus === "Pending" || !approvalStatus) {
      return (
          <View style={styles.statusContainer}>
            <View style={styles.statusIcon}>
              <Text style={styles.statusIconText}>⌛</Text>
            </View>

            <Text style={styles.statusHeading}>
              Application Under Review
            </Text>

            <Text style={styles.statusDescription}>
              Hello {currentUser.name},

              {"\n\n"}

              Your dealer registration has been submitted
              successfully. Our admin team is reviewing
              your application.

              {"\n\n"}

              You will receive access to wholesale pricing
              after your account is approved.
            </Text>

            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>
                PENDING APPROVAL
              </Text>
            </View>

            <TouchableOpacity
                style={styles.button}
                onPress={handleLogout}
            >
              <Text style={styles.buttonText}>
                Logout
              </Text>
            </TouchableOpacity>
          </View>
      );
    }

    // REJECTED DEALER
    if (approvalStatus === "Rejected") {
      return (
          <View style={styles.statusContainer}>
            <View style={styles.statusIcon}>
              <Text style={styles.statusIconText}>!</Text>
            </View>

            <Text style={styles.statusHeading}>
              Application Not Approved
            </Text>

            <Text style={styles.statusDescription}>
              Your dealer application has not been approved.
              Please contact Califnco administration for
              further information.
            </Text>

            <TouchableOpacity
                style={styles.button}
                onPress={handleLogout}
            >
              <Text style={styles.buttonText}>
                Logout
              </Text>
            </TouchableOpacity>
          </View>
      );
    }

    // APPROVED DEALER - WHOLESALE DASHBOARD
    if (approvalStatus === "Approved") {
      return (
          <DealerHomeScreen
              currentUser={currentUser}
              onLogout={handleLogout}
          />
      );
    }

    // UNKNOWN DEALER STATUS
    return (
        <View style={styles.statusContainer}>
          <Text style={styles.statusHeading}>
            Account status unavailable
          </Text>

          <TouchableOpacity
              style={styles.button}
              onPress={handleLogout}
          >
            <Text style={styles.buttonText}>
              Logout
            </Text>
          </TouchableOpacity>
        </View>
    );
  }

  // UNKNOWN ROLE
  if (currentUser) {
    return (
        <View style={styles.statusContainer}>
          <Text style={styles.statusHeading}>
            Account access unavailable
          </Text>

          <TouchableOpacity
              style={styles.button}
              onPress={handleLogout}
          >
            <Text style={styles.buttonText}>
              Logout
            </Text>
          </TouchableOpacity>
        </View>
    );
  }

  // CUSTOMER LOGIN AND REGISTRATION
  return (
      <KeyboardAvoidingView
          style={styles.container}
          behavior={
            Platform.OS === "ios"
                ? "padding"
                : undefined
          }
      >
        <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.logo}>
            CALIFNCO
          </Text>

          <Text style={styles.heading}>
            {isLogin
                ? "Welcome Back!"
                : "Create Account"}
          </Text>

          <Text style={styles.subtitle}>
            {isLogin
                ? "Login to continue shopping"
                : "Join us and explore our products"}
          </Text>

          {!isLogin && (
              <TextInput
                  style={styles.input}
                  placeholder="Full Name"
                  value={name}
                  onChangeText={setName}
              />
          )}

          <TextInput
              style={styles.input}
              placeholder="Email Address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
          />

          <TextInput
              style={styles.input}
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
          />

          <TouchableOpacity
              style={styles.button}
              onPress={isLogin ? handleLogin : handleRegister}
              disabled={loading}
          >
            {loading ? (
                <ActivityIndicator color="#FFFFFF" />
            ) : (
                <Text style={styles.buttonText}>
                  {isLogin ? "Login" : "Register"}
                </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
              onPress={() => {
                setIsLogin(!isLogin);
                setName("");
                setEmail("");
                setPassword("");
              }}
          >
            <Text style={styles.switchText}>
              {isLogin
                  ? "Don't have an account? Register"
                  : "Already have an account? Login"}
            </Text>
          </TouchableOpacity>

          {isLogin && (
              <>
                <View style={styles.separator}>
                  <View style={styles.separatorLine} />

                  <Text style={styles.separatorText}>
                    OR
                  </Text>

                  <View style={styles.separatorLine} />
                </View>

                <TouchableOpacity
                    style={styles.dealerButton}
                    onPress={() => {
                      setShowDealerRegistration(true);
                      setEmail("");
                      setPassword("");
                    }}
                >
                  <Text style={styles.dealerButtonText}>
                    Register as a Dealer
                  </Text>
                </TouchableOpacity>

                <Text style={styles.dealerInfo}>
                  Business owner? Apply for wholesale access.
                </Text>
              </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
  );
}

// STYLES
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F8FC",
    justifyContent: "center",
  },

  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 25,
  },

  logo: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#087E8B",
    textAlign: "center",
    marginBottom: 30,
    letterSpacing: 2,
  },

  heading: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#172B4D",
    textAlign: "center",
  },

  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 25,
  },

  loadingText: {
    textAlign: "center",
    marginTop: 15,
    color: "#6B7280",
  },

  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DDE3EA",
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    fontSize: 15,
  },

  button: {
    backgroundColor: "#087E8B",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
    width: "100%",
  },

  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },

  switchText: {
    textAlign: "center",
    color: "#087E8B",
    marginTop: 25,
    fontWeight: "600",
  },

  separator: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 22,
  },

  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#DDE3EA",
  },

  separatorText: {
    marginHorizontal: 12,
    color: "#9CA3AF",
    fontSize: 11,
  },

  dealerButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#087E8B",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },

  dealerButtonText: {
    color: "#087E8B",
    fontSize: 14,
    fontWeight: "bold",
  },

  dealerInfo: {
    color: "#6B7280",
    textAlign: "center",
    fontSize: 11,
    marginTop: 12,
  },

  statusContainer: {
    flex: 1,
    backgroundColor: "#F5F8FC",
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },

  statusIcon: {
    height: 75,
    width: 75,
    borderRadius: 25,
    backgroundColor: "#E0F2F1",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 22,
  },

  statusIconText: {
    color: "#087E8B",
    fontSize: 34,
    fontWeight: "bold",
  },

  statusHeading: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#172B4D",
    textAlign: "center",
    marginBottom: 15,
  },

  statusDescription: {
    fontSize: 14,
    lineHeight: 23,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 22,
  },

  pendingBadge: {
    backgroundColor: "#FFF3DF",
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 20,
    marginBottom: 15,
  },

  pendingBadgeText: {
    color: "#B7791F",
    fontSize: 11,
    fontWeight: "bold",
  },

  approvedBadge: {
    backgroundColor: "#E5F6ED",
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 20,
    marginBottom: 15,
  },

  approvedBadgeText: {
    color: "#16805A",
    fontSize: 11,
    fontWeight: "bold",
  },
});
