const mongoose = require("mongoose");

const communitySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            default: ""
        },

        category: {
            type: String,
            default: "General"
        },

        city: {
            type: String,
            default: ""
        },

        image: {
            type: String,
            default: ""
        },

        members: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
}],

createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
}
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Community", communitySchema);