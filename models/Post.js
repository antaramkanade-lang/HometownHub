const mongoose = require("mongoose");

const postSchema = new mongoose.Schema(
    {
        community: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Community",
            required: true
        },

        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        content: {
    type: String,
    trim: true,
    maxlength: 1000,
    default: ""
},

image: {
    type: String,
    default: ""
},
        likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
}],

comments: [{
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    text: {
        type: String,
        required: true,
        trim: true,
        maxlength: 500
    },

    createdAt: {
        type: Date,
        default: Date.now
    }
}]
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Post", postSchema);