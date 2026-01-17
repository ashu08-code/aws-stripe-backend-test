// index.js
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import Stripe from "stripe";
import Order from "./models/Order.js";
import connectDB from "./config/db.js";
import Test from "./models/Test.js";

dotenv.config();

const app = express();
app.use(cors());

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

connectDB();

app.get("/", (req, res) => {
  res.send("Stripe backend running... Ashu");
});

app.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  (req, res) => {
    const sig = req.headers["stripe-signature"];

    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.log("Webhook signature verification failed.", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // ✅ Handle successful payment
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;

      console.log("✅ Payment confirmed");
      console.log("Session ID:", session.id);
      console.log("Amount:", session.amount_total);
      console.log("Customer Email:", session.customer_details?.email);

      // 👉 Here you will update DB later
    }

    res.json({ received: true });
  }
);

app.use(express.json());


app.post("/test/create", async (req, res) => {
  try {
    const { name, email, message, amount } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: "Name and Email are required",
      });
    }

    const data = await Test.create({
      name,
      email,
      message,
      amount,
    });

    res.status(201).json({
      success: true,
      message: "Test data saved successfully ✅",
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error saving test data",
      error: error.message,
    });
  }
});

app.get("/test/list", async (req, res) => {
  try {
    const data = await Test.find().sort({ createdAt: -1 });

    if (data.length === 0) {
      return res.json({
        success: true,
        message: "No test data found ⚠️",
        data: [],
      });
    }

    res.json({
      success: true,
      message: "Test data fetched successfully ✅",
      count: data.length,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching test data",
      error: error.message,
    });
  }
});




app.post("/create-checkout-session", async (req, res) => {
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "inr",
            product_data: {
              name: "Stripe Learning Product",
            },
            unit_amount: 49900, // ₹499
          },
          quantity: 1,
        },
      ],
      success_url: "http://localhost:3000/success",
      cancel_url: "http://localhost:3000/cancel",
    });

    res.json({ url: session.url });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/create-order", async (req, res) => {
  const { items } = req.body;

  const amount = items.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );

  const order = await Order.create({
    items,
    amount,
  });

  res.json(order);
});

app.post("/create-payment-intent", async (req, res) => {
  const { orderId } = req.body;

  const order = await Order.findById(orderId);

  const paymentIntent = await stripe.paymentIntents.create({
    amount: order.amount,
    currency: "inr",
    metadata: {
      orderId: order._id.toString(),
    },
  });

  order.paymentIntentId = paymentIntent.id;
  await order.save();

  res.json({
    clientSecret: paymentIntent.client_secret,
  });
});


app.listen(5000, () => {
  console.log("Server running on port 5000");
});
