
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "../firebase/firebase";

export const adminLogin = async (email, password) => {
    const userCredential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
    );

    const user = userCredential.user;

    const userRef = doc(db, "users", user.uid);
    const userSnapshot = await getDoc(userRef);

    if (!userSnapshot.exists()) {
        await signOut(auth);
        throw new Error("Admin profile not found.");
    }

    const userData = userSnapshot.data();

    if (userData.role !== "admin") {
        await signOut(auth);
        throw new Error("Access denied. Admin accounts only.");
    }

    return {
        uid: user.uid,
        name: userData.name,
        email: userData.email,
        role: userData.role,
    };
};

export const adminLogout = async () => {
    await signOut(auth);
};
