const auth = (req, res, next) => {
    if (!req.session.userId) {
        if (req.xhr || req.headers.accept?.includes("application/json") || req.headers["content-type"]?.includes("application/json")) {
            return res.status(401).json({ error: "Unauthorized. Please log in." });
        }
        return res.redirect('/auth/login');
    }
    next();
};
export default auth;