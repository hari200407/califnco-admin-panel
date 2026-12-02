
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
} from "firebase/auth";

import {
    doc,
    setDoc,
    getDoc,
    serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

// CUSTOMER REGISTRATION
export const registerCustomer = async (name, email, password) => {

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
        throw new Error("Name, email and password are required.");
    }

    try {

        // Step 1: Create Firebase Authentication account
        const userCredential = await createUserWithEmailAndPassword(
            auth,
            cleanEmail,
            password
        );

        const user = userCredential.user;

        // Step 2: Create customer profile in Firestore
        await setDoc(doc(db, "users", user.uid), {
            uid: user.uid,
            name: cleanName,
            email: cleanEmail,
            role: "customer",
            createdAt: serverTimestamp(),
        });

        return user;

    } catch (error) {
        console.log("Registration error:", error);
        throw error;
    }
};


export const registerDealer = async (name, email, password, phone, businessName) => {
    const userCredential = await createUserWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
    );

    const user = userCredential.user;

    const dealerProfile = {
        uid: user.uid,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        businessName: businessName.trim(),
        role: "dealer",
        approvalStatus: "Pending",
        createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, "users", user.uid), dealerProfile);

    return dealerProfile;
};



// USER LOGIN
export const loginUser = async (email, password) => {

    try {

        const cleanEmail = email.trim().toLowerCase();

        // Step 1: Authenticate user
        const userCredential = await signInWithEmailAndPassword(
            auth,
            cleanEmail,
            password
        );

        const user = userCredential.user;

        // Step 2: Retrieve user profile
        const userRef = doc(db, "users", user.uid);

        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {

            await signOut(auth);

            throw new Error("User profile not found.");

        }

        const userData = userSnapshot.data();

        return {
            ...userData,
            uid: user.uid,
            email: userData.email || user.email,
            name: userData.name || user.displayName || "",
        };

    } catch (error) {

        console.log("Login error:", error);
        throw error;

    }
};


// USER LOGOUT
export const logoutUser = async () => {

    try {

        await signOut(auth);

    } catch (error) {

        console.log("Logout error:", error);
        throw error;

    }



};
