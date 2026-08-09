import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";

// GET /auth/register - Show registration page
const showRegister = (req, res) => {
    res.render("auth/register", { message: null });
}
// get login
const showLogin = (req, res) => {
    res.render("auth/login", { message: null })
}


// to database
const register = async (req, res) => {
    const { email, password, phone } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    try {
        const existEmail = await prisma.user.findUnique({ where: { email } })

        if (existEmail) {
            return res.render('auth/register', { message: "Email already existe" })
        }
        await prisma.user.create({
            data: {
                username: email.split("@")[0],
                email,
                password: hashedPassword,
                phone
            }
        });
        res.redirect("/auth/login")
    } catch (error) {
        console.log("Error during registration: ", error.message)
    }
}

const login = async (req, res) => {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
        return res.render('auth/login', { message: "email not found" })
    }
    if (user && (await bcrypt.compare(password, user.password))) {
        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.status = true;
        req.session.save(() => {
            res.redirect("/")
        });

    } else {
        return res.render('auth/login', { message: 'Invalid password' })
    }
}
const logout = (req, res) => {
    req.session.destroy();
    res.redirect("/")

}


const showForgetPassword = (req, res) => {
    res.render("auth/forget-password", { message: null })// to ui

}

// post 
const forgetPassword = async (req, res) => {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
        // send email
        res.render('auth/change-password', { email, message: null })
    } else {
        res.render("auth/forget-password", { message: "Email is not found " })
    }
}
const showChangePassword = async (req, res) => {
    let email = req.query.email || req.body?.email || "";
    if (!email && req.session.userId) {
        const user = await prisma.user.findUnique({
            where: { id: req.session.userId },
            select: { email: true }
        });
        if (user) {
            email = user.email;
        }
    }
    res.render("auth/change-password", { email, message: null });
};

const changePassword = async (req, res) => {
    let { email, password, confirmPassword } = req.body;
    if (!email && req.session.userId) {
        const user = await prisma.user.findUnique({
            where: { id: req.session.userId },
            select: { email: true }
        });
        if (user) {
            email = user.email;
        }
    }

    if (!email) {
        return res.render("auth/change-password", { email: "", message: "User email not found. Please log in or request a password reset." });
    }

    if (password !== confirmPassword) {
        return res.render("auth/change-password", { email, message: "Passwords do not match" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.user.update({
        where: { email },
        data: { password: hashedPassword }
    });
    res.redirect("/auth/login");
};
export default { showRegister, showLogin, register, login, logout, showForgetPassword, forgetPassword, showChangePassword, changePassword };