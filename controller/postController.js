import prisma from "../lib/prisma.js";
const listPost = async (req, res) => {
    const posts = await prisma.post.findMany({
        where: { authorId: req.session.userId },//auth user
        include: { author: true }
    });
    res.render('posts/list', { posts })
}



const showCreateForm = async (req, res) => {
    res.render("posts/create")
}
const createPost = async (req, res) => {
    const { title, content } = req.body;
    // check if userId is stored in session (login user)
    const authorId = req.session.userId;
    if (!authorId) {
        return res.redirect("/auth/login")
    }
    await prisma.post.create({
        data: {
            title,
            content,
            authorId
        }

    });
    res.redirect("/posts")
}

// post deatils
const showPost = async (req, res) => {
    const post = await prisma.post.findUnique({
        where: { id: parseInt(req.params.id) },
        include: { author: true }
    })
    res.render("posts/show", { post, title: "Post Details" })
}
const showEditForm = async (req, res) => {
    const post = await prisma.post.findUnique({
        where: { id: parseInt(req.params.id) },

    })
    if (post.authorId !== req.session.userId) {
        return res.status(403).send("You are not authorized to edit this post")
    }
    res.render("posts/edit", { post })
}


const updatePost = async (req, res) => {
    const { title, content } = req.body;
    await prisma.post.update({
        where: { id: parseInt(req.params.id) },
        data: { title, content }


    })
    res.redirect('/posts')
}

const deletePost = async (req, res) => {
    const post = await prisma.post.findUnique({
        where: { id: parseInt(req.params.id) }
    });
    if (post.authorId !== req.session.userId) {
        return res.status(403).send("You are not authorized to delete this post")
    }
    await prisma.post.delete({
        where: { id: parseInt(req.params.id) }
    });
    res.redirect("/posts")
}

export default {
    listPost, showCreateForm, createPost, showEditForm, updatePost, deletePost, showPost
}