const express = require("express");
const multer = require("multer");
const { authenticate } = require("../middleware/authenticate");
const { listConversations, getMessages, postMessage, markRead, getUnreadBadgeCount } = require("../controllers/chatController");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(authenticate);
router.get("/conversations", listConversations);
router.get("/messages", getMessages);
router.post("/messages", upload.single("image"), postMessage);
router.post("/messages/read", markRead);
router.get("/unread-count", getUnreadBadgeCount);

module.exports = router;
