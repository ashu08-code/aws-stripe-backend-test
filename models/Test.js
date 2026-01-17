import mongoose from "mongoose";

const testSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    message: {
      type: String,
    },
    amount: {
      type: Number,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Test", testSchema);
