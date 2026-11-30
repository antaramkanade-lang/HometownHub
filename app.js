require("dotenv").config();


const express = require("express");
const mongoose = require("mongoose");

const { createServer } = require("http");
const { Server } = require("socket.io");
const bcrypt = require("bcrypt");
const session = require("express-session");

const connectMongo = require("connect-mongo");
const MongoStore = connectMongo.MongoStore || connectMongo.default || connectMongo;
const User = require("./models/user");

const Community = require("./models/Community");
const Post = require("./models/Post");
const Notification = require("./models/Notification");

const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();

const server = createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 8080;

// COMMUNITY POST IMAGE UPLOAD

const postUploadFolder = path.join(__dirname, "public", "uploads", "posts");

fs.mkdirSync(postUploadFolder, { recursive: true });

const postStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, postUploadFolder);
    },

    filename: function (req, file, cb) {
        const uniqueName =
            Date.now() + "-" +
            Math.round(Math.random() * 1e9);

        cb(null, uniqueName + path.extname(file.originalname).toLowerCase());
    }
});

const postImageUpload = multer({
    storage: postStorage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: function (req, file, cb) {
        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG and WEBP images are allowed."));
        }
    }
}).single("image");

// EJS configuration
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Middleware
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session configuration
// Session configuration
const sessionMiddleware = session({
    name: "hometownhub.sid",

    secret: process.env.SESSION_SECRET,

    resave: false,
    saveUninitialized: false,

    store: MongoStore.create({
        mongoUrl: process.env.MONGO_URI
    }),

    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 1000 * 60 * 60 * 24 * 7
    }
});

app.use(sessionMiddleware);

// Share Express sessions with Socket.IO
io.engine.use(sessionMiddleware);

// Socket.IO authentication
io.use((socket, next) => {
    const session = socket.request.session;

    if (!session || !session.userId) {
        return next(new Error("Unauthorized"));
    }

    socket.userId = session.userId.toString();
    next();
});

// Connect each logged-in user to their private notification room
io.on("connection", (socket) => {
    socket.join(socket.userId);

    console.log("User connected to notifications:", socket.userId);
});

// CREATE AND SEND REAL-TIME NOTIFICATIONS
async function createAndSendNotification(notificationData) {
    try {
        // Save notification in MongoDB
        const notification = await Notification.create(notificationData);

        // Get sender details for the notification
        const populatedNotification = await Notification.findById(notification._id)
            .populate("sender", "name profilePicture")
            .lean();

        // Get recipient's latest unread notification count
        const unreadNotificationCount = await Notification.countDocuments({
            recipient: notificationData.recipient,
            isRead: false
        });

        // Send notification to recipient's private Socket.IO room
        const recipientRoom = notificationData.recipient.toString();

        io.to(recipientRoom).emit("newNotification", {
            notification: populatedNotification,
            unreadNotificationCount
        });

        console.log("Real-time notification sent:", notificationData.type);

        return notification;

    } catch (error) {
        console.error("Create notification error:", error);
        throw error;
    }
}

// Make logged-in user available to EJS
app.use((req, res, next) => {
    res.locals.userId = req.session.userId || null;
    res.locals.userName = req.session.userName || null;
    next();
});

// Protect private routes
function requireLogin(req, res, next) {
    if (!req.session.userId) {
        return res.redirect("/login");
    }

    next();
}
const uploadDirectory = path.join(__dirname, "public", "uploads");

fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const extension = {
            "image/jpeg": ".jpg",
            "image/png": ".png",
            "image/webp": ".webp"
        }[file.mimetype];

        cb(null, crypto.randomUUID() + extension);
    }
});

const upload = multer({
    storage,

    limits: {
        fileSize: 2 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        const allowed = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG and WEBP images are allowed."));
        }
    }
});

// Homepage
app.get("/", async (req, res) => {
    try {
        let unreadNotificationCount = 0;

        const isLoggedIn = !!req.session.userId;

        if (isLoggedIn) {
            unreadNotificationCount = await Notification.countDocuments({
                recipient: req.session.userId,
                isRead: false
            });
        }

        res.render("index", {
            isLoggedIn,
            unreadNotificationCount
        });

    } catch (error) {
        console.error("Homepage error:", error);
        res.status(500).send("Unable to load homepage.");
    }
});

// Login page
app.get("/login", (req, res) => {
    if (req.session.userId) {
        return res.redirect("/dashboard");
    }

    res.render("login");
});

// Signup page
app.get("/signup", (req, res) => {
    if (req.session.userId) {
        return res.redirect("/dashboard");
    }

    res.render("signup");
});

// Register user
app.post("/signup", async (req, res) => {
    try {
        const { name, email, hometown, password } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof hometown !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Please fill in all fields."
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        const cleanHometown = hometown.trim();

        if (!cleanName || !cleanEmail || !cleanHometown || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Fill all fields and use a password of at least 8 characters."
            });
        }

        const existingUser = await User.findOne({
            email: cleanEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const newUser = await User.create({
            name: cleanName,
            email: cleanEmail,
            hometown: cleanHometown,
            password: hashedPassword
        });

        req.session.regenerate((err) => {
            if (err) {
                console.error(err);
                return res.status(500).json({
                    success: false,
                    message: "Account created. Please log in."
                });
            }

            req.session.userId = newUser._id.toString();
            req.session.userName = newUser.name;

            req.session.save((saveErr) => {
                if (saveErr) {
                    console.error(saveErr);
                    return res.status(500).json({
                        success: false,
                        message: "Account created. Please log in."
                    });
                }

                res.json({
                    success: true,
                    redirect: "/dashboard"
                });
            });
        });

    } catch (error) {
        console.error(error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        res.status(500).json({
            success: false,
            message: "Something went wrong during signup."
        });
    }
});

// Login user
app.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Enter your email and password."
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        req.session.regenerate((err) => {
            if (err) {
                console.error(err);
                return res.status(500).json({
                    success: false,
                    message: "Unable to log in right now."
                });
            }

            req.session.userId = user._id.toString();
            req.session.userName = user.name;

            req.session.save((saveErr) => {
                if (saveErr) {
                    console.error(saveErr);
                    return res.status(500).json({
                        success: false,
                        message: "Unable to log in right now."
                    });
                }

                res.json({
                    success: true,
                    redirect: "/dashboard"
                });
            });
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Something went wrong during login."
        });
    }
});

// Protected dashboard
app.get("/dashboard", requireLogin, async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);

        if (!user) {
            return res.redirect("/login");
        }

        // Get communities joined by the user
        const myCommunities = await Community.find({
            members: user._id
        }).lean();

        // Count stories created by the logged-in user
        const myPostsCount = await Post.countDocuments({
            author: user._id
        });

        // Count unread notifications for the logged-in user
        const unreadNotificationCount = await Notification.countDocuments({
            recipient: req.session.userId,
            isRead: false
        });

        res.render("dashboard", {
            user,
            myCommunities,
            myPostsCount,
            unreadNotificationCount
        });

    } catch (error) {
        console.error("Dashboard error:", error);
        res.status(500).send("Unable to load dashboard.");
    }
});

// DISPLAY MY STORIES
app.get("/my-stories", requireLogin, async (req, res) => {
    try {
        const myPosts = await Post.find({
            author: req.session.userId
        })
        .populate("community", "name")
        .sort({ createdAt: -1 })
        .lean();

        const unreadNotificationCount = await Notification.countDocuments({
            recipient: req.session.userId,
            isRead: false
        });

        res.render("my-stories", {
            myPosts,
            unreadNotificationCount
        });

    } catch (error) {
        console.error("My Stories error:", error);
        res.status(500).send("Unable to load your stories.");
    }
});

// UPDATE STORY
app.post("/my-stories/:id/edit", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid story ID.");
        }

        const content =
            typeof req.body.content === "string"
                ? req.body.content.trim()
                : "";

        if (content.length > 1000) {
            return res.status(400).send("Story cannot exceed 1000 characters.");
        }

        const story = await Post.findOne({
            _id: req.params.id,
            author: req.session.userId
        });

        if (!story) {
            return res.status(404).send("Story not found or access denied.");
        }

        if (!content && !story.image) {
            return res.status(400).send("Story cannot be empty.");
        }

        story.content = content;
        await story.save();

        res.redirect("/my-stories");

    } catch (error) {
        console.error("Update story error:", error);
        res.status(500).send("Unable to update story.");
    }
});
// PERSONALIZED COMMUNITY FEED
app.get("/feed", requireLogin, async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);

        if (!user) {
            return res.redirect("/login");
        }

        const joinedCommunities = await Community.find({
            members: user._id
        }).select("_id").lean();

        const communityIds = joinedCommunities.map(
            community => community._id
        );

        const feedPosts = await Post.find({
            community: { $in: communityIds }
        })
        .populate("author", "name profilePicture")
        .populate("community", "name")
        .populate("comments.author", "name profilePicture")
        .sort({ createdAt: -1 })
        .lean();

        // Count unread notifications
        const unreadNotificationCount = await Notification.countDocuments({
            recipient: user._id,
            isRead: false
        });

        res.render("feed", {
            user,
            feedPosts,
            unreadNotificationCount
        });

    } catch (error) {
        console.error("Feed error:", error);
        res.status(500).send("Unable to load community feed.");
    }
});
// Logout
app.post("/logout", (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Unable to log out.");
        }

        res.clearCookie("hometownhub.sid");
        res.redirect("/login");
    });
});

// DISPLAY ALL COMMUNITIES
app.get("/communities", requireLogin, async (req, res) => {
    try {
        const communities = await Community.find().lean();

        const unreadNotificationCount = await Notification.countDocuments({
            recipient: req.session.userId,
            isRead: false
        });

        console.log("Database:", mongoose.connection.name);
        console.log("Collection:", Community.collection.name);
        console.log("Communities:", JSON.stringify(communities, null, 2));
        console.log("Communities found:", communities.length);

        res.render("communities", {
            communities,
            userId: req.session.userId,
            unreadNotificationCount
        });

    } catch (error) {
        console.error(error);
        res.status(500).send("Unable to load communities.");
    }
});


// JOIN COMMUNITY + NOTIFICATIONS
app.post("/communities/:id/join", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid community ID.");
        }

        const community = await Community.findById(req.params.id);

        if (!community) {
            return res.status(404).send("Community not found.");
        }

        const userId = req.session.userId.toString();

        // Check whether user is already a member
        const alreadyMember = community.members.some(
            member => member.toString() === userId
        );

        if (alreadyMember) {
            return res.redirect("/communities");
        }

        // Add user to community
        community.members.addToSet(req.session.userId);
        await community.save();

        // Notify community creator
        if (community.createdBy &&
    community.createdBy.toString() !== userId) {

            try {
                const sender = await User.findById(req.session.userId);

                if (sender) {
                    await createAndSendNotification({
    recipient: community.createdBy,
    sender: sender._id,
    type: "community_join",
    message: `${sender.name} joined your community ${community.name}`,
    community: community._id
});
                }

            } catch (notificationError) {
                console.error(
                    "Community join notification error:",
                    notificationError
                );
            }
        }

        return res.redirect("/communities");

    } catch (error) {
        console.error("Join community error:", error);
        return res.status(500).send("Unable to join community.");
    }
});

// LEAVE COMMUNITY
app.post("/communities/:id/leave", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid community ID.");
        }

        const community = await Community.findByIdAndUpdate(
            req.params.id,
            {
                $pull: {
                    members: req.session.userId
                }
            },
            { new: true }
        );

        if (!community) {
            return res.status(404).send("Community not found.");
        }

        res.redirect("/communities");

    } catch (error) {
        console.error(error);
        res.status(500).send("Unable to leave community.");
    }
});

// SHOW CREATE COMMUNITY PAGE
app.get("/communities/create", requireLogin, async (req, res) => {
    try {
        const unreadNotificationCount = await Notification.countDocuments({
            recipient: req.session.userId,
            isRead: false
        });

        res.render("create-community", {
            error: null,
            unreadNotificationCount
        });

    } catch (error) {
        console.error("Create Community page error:", error);
        res.status(500).send("Unable to load Create Community page.");
    }
});


// CREATE NEW COMMUNITY
app.post("/communities/create", requireLogin, async (req, res) => {
    try {
        const { name, description, category, city } = req.body;

        if (
            typeof name !== "string" ||
            typeof description !== "string" ||
            typeof category !== "string" ||
            typeof city !== "string"
        ) {
            return res.status(400).render("create-community", {
                error: "Please fill in all fields correctly."
            });
        }

        const cleanName = name.trim();
        const cleanDescription = description.trim();
        const cleanCategory = category.trim();
        const cleanCity = city.trim();

        if (
            !cleanName ||
            !cleanDescription ||
            !cleanCategory ||
            !cleanCity ||
            cleanName.length > 80 ||
            cleanDescription.length > 500 ||
            cleanCategory.length > 50 ||
            cleanCity.length > 100
        ) {
            return res.status(400).render("create-community", {
                error: "Please check your community details."
            });
        }

        const allowedCategories = [
            "Technology",
            "Travel",
            "Food",
            "Art",
            "Sports",
            "Education",
            "General"
        ];

        if (!allowedCategories.includes(cleanCategory)) {
            return res.status(400).render("create-community", {
                error: "Please select a valid category."
            });
        }

        const community = await Community.create({
            name: cleanName,
            description: cleanDescription,
            category: cleanCategory,
            city: cleanCity,
            createdBy: req.session.userId,
            members: [req.session.userId]
        });

        res.redirect("/communities");

    } catch (error) {
        console.error("Create community error:", error);

        res.status(500).render("create-community", {
            error: "Unable to create community. Please try again."
        });
    }
});

// VIEW COMMUNITY DETAILS
app.get("/communities/:id", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid community ID.");
        }

        const community = await Community.findById(req.params.id).lean();

        if (!community) {
            return res.status(404).send("Community not found.");
        }

        const posts = await Post.find({
    community: community._id
})
.populate("author", "name profilePicture")
.populate("comments.author", "name profilePicture")
.sort({ createdAt: -1 })
.lean();


        const joined = community.members.some(
            member => member.toString() === req.session.userId.toString()
        );

        const isCreator = Boolean(
    community.createdBy &&
    community.createdBy.toString() === req.session.userId.toString()
);
const unreadNotificationCount = await Notification.countDocuments({
    recipient: req.session.userId,
    isRead: false
});

res.render("community-details", {
    community,
    posts,
    joined,
    currentUserId: req.session.userId,
    isCreator,
    unreadNotificationCount
});

    } catch (error) {
        console.error("Community details error:", error);
        res.status(500).send("Unable to load community.");
    }
});

// CREATE COMMUNITY POST
// CREATE POST WITH OPTIONAL IMAGE
app.post(
    "/communities/:id/posts",
    requireLogin,
    (req, res, next) => {
        postImageUpload(req, res, error => {
            if (error) {
                return res.status(400).send(error.message);
            }

            next();
        });
    },
    async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).send("Invalid community ID.");
            }

            const community = await Community.findById(req.params.id);

            if (!community) {
                return res.status(404).send("Community not found.");
            }

            const joined = community.members.some(
                member =>
                    member.toString() === req.session.userId.toString()
            );

            if (!joined) {
                return res.status(403).send(
                    "Join this community to create posts."
                );
            }

            const content =
                typeof req.body.content === "string"
                    ? req.body.content.trim()
                    : "";

            if (content.length > 1000) {
                return res.status(400).send(
                    "Post cannot exceed 1000 characters."
                );
            }

            if (!content && !req.file) {
                return res.status(400).send(
                    "Please write something or upload an image."
                );
            }

            const imagePath = req.file
                ? "/uploads/posts/" + req.file.filename
                : "";

            await Post.create({
                community: community._id,
                author: req.session.userId,
                content,
                image: imagePath
            });

            res.redirect(`/communities/${community._id}`);

        } catch (error) {
            console.error("Create post error:", error);
            res.status(500).send("Unable to create post.");
        }
    }
);
// SHOW SHARE STORY PAGE
app.get("/share-story", requireLogin, async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);

        if (!user) {
            return res.redirect("/login");
        }

        const myCommunities = await Community.find({
            members: user._id
        })
        .select("name city")
        .lean();

        const unreadNotificationCount = await Notification.countDocuments({
            recipient: req.session.userId,
            isRead: false
        });

        res.render("share-story", {
            user,
            myCommunities,
            unreadNotificationCount
        });

    } catch (error) {
        console.error("Share Story page error:", error);
        res.status(500).send("Unable to load Share Story page.");
    }
});

// LIKE OR UNLIKE A POST + NOTIFICATIONS
app.post("/posts/:id/like", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid post ID.");
        }

        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).send("Post not found.");
        }

        const community = await Community.findById(post.community);

        if (!community) {
            return res.status(404).send("Community not found.");
        }

        const isMember = community.members.some(
            member => member.toString() === req.session.userId.toString()
        );

        if (!isMember) {
            return res.status(403).send("Join the community to like posts.");
        }

        const alreadyLiked = (post.likes || []).some(
            id => id.toString() === req.session.userId.toString()
        );

        if (alreadyLiked) {

            // Unlike post
            await Post.findByIdAndUpdate(post._id, {
                $pull: { likes: req.session.userId }
            });

            // Remove the corresponding like notification
            await Notification.deleteOne({
                recipient: post.author,
                sender: req.session.userId,
                type: "like",
                post: post._id
            });

        } else {

            // Like post
            await Post.findByIdAndUpdate(post._id, {
                $addToSet: { likes: req.session.userId }
            });

            // Don't notify users when they like their own posts
            if (post.author.toString() !== req.session.userId.toString()) {

                const sender = await User.findById(req.session.userId);

                if (sender) {
                    await createAndSendNotification({
    recipient: post.author,
    sender: sender._id,
    type: "comment",
    message: `${sender.name} commented on your post`,
    post: post._id,
    community: community._id
});
                }
            }
        }

        // Return to Community Feed when liked from there
        if (req.body.returnTo === "feed") {
            return res.redirect("/feed");
        }

        // Otherwise return to the community page
        res.redirect(`/communities/${post.community}`);

    } catch (error) {
        console.error("Like notification error:", error);
        res.status(500).send("Unable to like post.");
    }
});

// COMMENT ON A POST + NOTIFICATIONS
app.post("/posts/:id/comments", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid post ID.");
        }

        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).send("Post not found.");
        }

        const community = await Community.findById(post.community);

        if (!community) {
            return res.status(404).send("Community not found.");
        }

        const isMember = community.members.some(
            member => member.toString() === req.session.userId.toString()
        );

        if (!isMember) {
            return res.status(403).send("Join the community to comment.");
        }

        const { text } = req.body;

        if (
            typeof text !== "string" ||
            !text.trim() ||
            text.trim().length > 500
        ) {
            return res.status(400).send(
                "Comment must contain 1–500 characters."
            );
        }

        // SAVE COMMENT
        await Post.findByIdAndUpdate(post._id, {
            $push: {
                comments: {
                    author: req.session.userId,
                    text: text.trim(),
                    createdAt: new Date()
                }
            }
        });

        // SEND NOTIFICATION TO POST OWNER
        // Do not notify users about their own comments
        if (post.author.toString() !== req.session.userId.toString()) {
            try {
                const sender = await User.findById(req.session.userId);

                if (sender) {
                    await createAndSendNotification({
    recipient: post.author,
    sender: sender._id,
    type: "comment",
    message: `${sender.name} commented on your post`,
    post: post._id,
    community: community._id
});
                }

            } catch (notificationError) {
                console.error(
                    "Comment notification error:",
                    notificationError
                );
            }
        }

        // Return to Community Feed if comment was made there
        if (req.body.returnTo === "feed") {
            return res.redirect("/feed");
        }

        // Otherwise return to the original community
        return res.redirect(`/communities/${post.community}`);

    } catch (error) {
        console.error("Comment error:", error);
        return res.status(500).send("Unable to add comment.");
    }
});
// DELETE OWN COMMENT
app.post("/posts/:postId/comments/:commentId/delete", requireLogin, async (req, res) => {
    try {
        const { postId, commentId } = req.params;

        if (
            !mongoose.isValidObjectId(postId) ||
            !mongoose.isValidObjectId(commentId)
        ) {
            return res.status(400).send("Invalid ID.");
        }

        const post = await Post.findOne({
            _id: postId,
            comments: {
                $elemMatch: {
                    _id: commentId,
                    author: req.session.userId
                }
            }
        });

        if (!post) {
            return res.status(404).send("Comment not found or access denied.");
        }

        await Post.updateOne(
            { _id: postId },
            { $pull: { comments: { _id: commentId, author: req.session.userId } } }
        );

        if (req.body.returnTo === "feed") {
            return res.redirect("/feed");
        }

        res.redirect(`/communities/${post.community}`);

    } catch (error) {
        console.error("Delete comment error:", error);
        res.status(500).send("Unable to delete comment.");
    }
});
// DELETE YOUR OWN POST
app.post("/posts/:id/delete", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid post ID.");
        }

        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).send("Post not found.");
        }

        if (post.author.toString() !== req.session.userId.toString()) {
            return res.status(403).send("You can only delete your own posts.");
        }

        const communityId = post.community;

        await Post.findByIdAndDelete(post._id);

        res.redirect(`/communities/${communityId}`);

    } catch (error) {
        console.error("Delete error:", error);
        res.status(500).send("Unable to delete post.");
    }
});

// SHOW EDIT COMMUNITY PAGE
app.get("/communities/:id/edit", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid community ID.");
        }

        const community = await Community.findById(req.params.id);

        if (!community) {
            return res.status(404).send("Community not found.");
        }

        if (
            !community.createdBy ||
            community.createdBy.toString() !== req.session.userId.toString()
        ) {
            return res.status(403).send("Only the creator can edit this community.");
        }

        const unreadNotificationCount = await Notification.countDocuments({
            recipient: req.session.userId,
            isRead: false
        });

        res.render("edit-community", {
            community,
            error: null,
            unreadNotificationCount
        });

    } catch (error) {
        console.error("Edit community page error:", error);
        res.status(500).send("Unable to open edit page.");
    }
});

// UPDATE COMMUNITY
app.post("/communities/:id/edit", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid community ID.");
        }

        const community = await Community.findById(req.params.id);

        if (!community) {
            return res.status(404).send("Community not found.");
        }

        if (
            !community.createdBy ||
            community.createdBy.toString() !== req.session.userId.toString()
        ) {
            return res.status(403).send("Only the creator can edit this community.");
        }

        const { name, description, category, city } = req.body;

        const allowedCategories = [
            "Technology",
            "Travel",
            "Food",
            "Art",
            "Sports",
            "Education",
            "General"
        ];

        if (
            typeof name !== "string" ||
            typeof description !== "string" ||
            typeof category !== "string" ||
            typeof city !== "string" ||
            !name.trim() ||
            !description.trim() ||
            !city.trim() ||
            name.trim().length > 80 ||
            description.trim().length > 500 ||
            city.trim().length > 100 ||
            !allowedCategories.includes(category)
        ) {
            return res.status(400).render("edit-community", {
                community,
                error: "Please enter valid community details."
            });
        }

        community.name = name.trim();
        community.description = description.trim();
        community.category = category;
        community.city = city.trim();

        await community.save();

        res.redirect(`/communities/${community._id}`);

    } catch (error) {
        console.error("Update community error:", error);
        res.status(500).send("Unable to update community.");
    }
});

// DELETE COMMUNITY
app.post("/communities/:id/delete", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid community ID.");
        }

        const community = await Community.findById(req.params.id);

        if (!community) {
            return res.status(404).send("Community not found.");
        }

        if (
            !community.createdBy ||
            community.createdBy.toString() !== req.session.userId.toString()
        ) {
            return res.status(403).send("Only the creator can delete this community.");
        }

        // Delete posts belonging to this community
        await Post.deleteMany({ community: community._id });

        // Delete the community
        await Community.findByIdAndDelete(community._id);

        res.redirect("/communities");

    } catch (error) {
        console.error("Delete community error:", error);
        res.status(500).send("Unable to delete community.");
    }
});
// Start server after database connection
async function startServer() {
    try {
        if (!process.env.MONGO_URI || !process.env.SESSION_SECRET) {
            throw new Error("Missing MONGO_URI or SESSION_SECRET in .env");
        }

        await mongoose.connect(process.env.MONGO_URI);

        const count = await Community.countDocuments();

if (count === 0) {
    await Community.insertMany([
        {
            name: "Pune Developers",
            description: "A community for developers and technology enthusiasts.",
            category: "Technology",
            city: "Pune",
            image: "",
            members: []
        },
        {
            name: "Nashik Explorers",
            description: "Explore places, food and events around Nashik.",
            category: "Travel",
            city: "Nashik",
            image: "",
            members: []
        }
    ]);

    console.log("Sample communities added successfully!");
}

        console.log("MongoDB connected successfully!");

        server.listen(PORT, () => {
    console.log(`Hometown Hub running at http://localhost:${PORT}`);
});

    } catch (error) {
        console.error("Startup error:", error.message);
        process.exit(1);
    }
}
// VIEW USER PROFILE
app.get("/profile", requireLogin, async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);

        if (!user) {
            return res.redirect("/login");
        }

        const unreadNotificationCount = await Notification.countDocuments({
            recipient: req.session.userId,
            isRead: false
        });

        res.render("profile", {
            user,
            unreadNotificationCount
        });

    } catch (error) {
        console.error(error);
        res.status(500).send("Unable to load profile.");
    }
});

// UPDATE USER PROFILE
app.post("/profile", requireLogin, upload.single("profilePicture"), async (req, res) => {
    try {
        const { name, hometown, bio, interests } = req.body;

        if (
            typeof name !== "string" ||
            typeof hometown !== "string" ||
            typeof bio !== "string"
        ) {
            return res.status(400).send("Invalid profile information.");
        }

        const cleanName = name.trim();
        const cleanHometown = hometown.trim();
        const cleanBio = bio.trim();

        if (
            !cleanName ||
            !cleanHometown ||
            cleanName.length > 80 ||
            cleanHometown.length > 100 ||
            cleanBio.length > 300
        ) {
            return res.status(400).send("Please check your profile fields.");
        }

        const allowedInterests = [
            "Music", "Photography", "Travel", "Food",
            "Technology", "Art", "Sports", "Gaming"
        ];

        const selectedInterests = Array.isArray(interests)
            ? interests
            : interests ? [interests] : [];

        const updates = {
            name: cleanName,
            hometown: cleanHometown,
            bio: cleanBio,
            interests: selectedInterests.filter(
                interest => allowedInterests.includes(interest)
            )
        };

        if (req.file) {
            updates.profilePicture = "/uploads/" + req.file.filename;
        }

        const user = await User.findByIdAndUpdate(
            req.session.userId,
            updates,
            { new: true, runValidators: true }
        );

        if (!user) {
            return res.redirect("/login");
        }

        req.session.userName = user.name;

        res.redirect("/profile?updated=1");

    } catch (error) {
        console.error(error);
        res.status(500).send("Unable to update profile.");
    }
});

// ========================================
// NOTIFICATIONS
// ========================================

// VIEW NOTIFICATIONS
app.get("/notifications", requireLogin, async (req, res) => {
    try {
        const notifications = await Notification.find({
            recipient: req.session.userId
        })
            .populate("sender", "name profilePicture")
            .sort({ createdAt: -1 })
            .lean();

        res.render("notifications", {
            notifications
        });

    } catch (error) {
        console.error("Notifications error:", error);
        res.status(500).send("Unable to load notifications.");
    }
});

// OPEN NOTIFICATION
app.get("/notifications/:id/open", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid notification ID.");
        }

        const notification = await Notification.findOne({
            _id: req.params.id,
            recipient: req.session.userId
        });

        if (!notification) {
            return res.status(404).send("Notification not found.");
        }

        // Mark notification as read
        notification.isRead = true;
        await notification.save();

        // Open the related community
        if (notification.community) {
            const communityExists = await Community.exists({
                _id: notification.community
            });

            if (communityExists) {
                return res.redirect(
                    `/communities/${notification.community}`
                );
            }
        }

        return res.redirect("/notifications");

    } catch (error) {
        console.error("Open notification error:", error);
        res.status(500).send("Unable to open notification.");
    }
});

// MARK NOTIFICATION AS READ
app.post("/notifications/:id/read", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid notification ID.");
        }

        await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                recipient: req.session.userId
            },
            { isRead: true }
        );

        res.redirect("/notifications");

    } catch (error) {
        console.error("Mark notification read error:", error);
        res.status(500).send("Unable to update notification.");
    }
});

// DELETE NOTIFICATION
app.post("/notifications/:id/delete", requireLogin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid notification ID.");
        }

        await Notification.findOneAndDelete({
            _id: req.params.id,
            recipient: req.session.userId
        });

        res.redirect("/notifications");

    } catch (error) {
        console.error("Delete notification error:", error);
        res.status(500).send("Unable to delete notification.");
    }
});

// MARK ALL NOTIFICATIONS AS READ
app.post("/notifications/read-all", requireLogin, async (req, res) => {
    try {
        await Notification.updateMany(
            {
                recipient: req.session.userId,
                isRead: false
            },
            { $set: { isRead: true } }
        );

        res.redirect("/notifications");

    } catch (error) {
        console.error("Mark all read error:", error);
        res.status(500).send("Unable to update notifications.");
    }
});

startServer();