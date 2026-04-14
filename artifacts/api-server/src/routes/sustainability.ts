import { Router, type NextFunction, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
  AwardCertificateBody,
  AwardIndustrialVisitBody,
  CreateContestBody,
  GetAdminActionsQueryParams,
  GetLeaderboardQueryParams,
  GetMyActionsQueryParams,
  GetProfileQueryParams,
  LoginBody,
  RegisterBody,
  SelectContestWinnersBody,
} from "@workspace/api-zod";
import { prisma } from "../lib/prisma";
import { certificateProgress, nextThreshold, pointsForAction } from "../lib/points";

const router: Router = Router();
const uploadsDir = path.resolve(process.cwd(), "artifacts/api-server/uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (_req, file, cb) => {
      const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "-");
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}-${safe}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
});

type JwtUser = { id: string; role: "student" | "admin"; email: string };
type AuthedRequest = Request & { user?: JwtUser };

const jwtSecret = process.env.SESSION_SECRET ?? "development-session-secret";

function publicUser(user: { id: string; name: string; email: string; role: "student" | "admin"; points: number; profilePic: string | null; createdAt: Date }) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    points: user.points,
    profilePic: user.profilePic,
    createdAt: user.createdAt,
  };
}

function tokenFor(user: { id: string; role: "student" | "admin"; email: string }) {
  return jwt.sign({ id: user.id, role: user.role, email: user.email }, jwtSecret, { expiresIn: "7d" });
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  try {
    req.user = jwt.verify(token, jwtSecret) as JwtUser;
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired session" });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin") {
    res.status(403).json({ message: "Admin access required" });
    return;
  }
  next();
}

async function rankForUser(userId: string) {
  const students = await prisma.user.findMany({ where: { role: "student" }, orderBy: [{ points: "desc" }, { createdAt: "asc" }] });
  const index = students.findIndex((student) => student.id === userId);
  return index >= 0 ? index + 1 : 0;
}

function sinceForPeriod(period: "weekly" | "monthly" | "alltime") {
  const now = new Date();
  if (period === "weekly") return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (period === "monthly") return new Date(now.getFullYear(), now.getMonth(), 1);
  return null;
}

router.post("/auth/register", async (req, res, next) => {
  try {
    const body = RegisterBody.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (existing) {
      res.status(409).json({ message: "Email is already registered" });
      return;
    }
    const password = await bcrypt.hash(body.password, 12);
    const user = await prisma.user.create({ data: { name: body.name, email: body.email.toLowerCase(), password, role: body.role } });
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post("/auth/login", async (req, res, next) => {
  try {
    const body = LoginBody.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || user.role !== body.role || !(await bcrypt.compare(body.password, user.password))) {
      res.status(401).json({ message: "Invalid email, password, or role" });
      return;
    }
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.get("/auth/me", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    res.json(publicUser(user));
  } catch (error) {
    next(error);
  }
});

router.get("/dashboard/me", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    const since = sinceForPeriod("weekly")!;
    const [weekly, recentActions, certificatesCount, visitsCount] = await Promise.all([
      prisma.action.aggregate({ where: { userId: user.id, status: "approved", timestamp: { gte: since } }, _sum: { points: true } }),
      prisma.action.findMany({ where: { userId: user.id }, orderBy: { timestamp: "desc" }, take: 10 }),
      prisma.certificate.count({ where: { userId: user.id } }),
      prisma.industrialVisit.count({ where: { userId: user.id } }),
    ]);
    res.json({
      user: publicUser(user),
      weeklyPoints: weekly._sum.points ?? 0,
      certificateProgress: certificateProgress(user.points),
      nextThreshold: nextThreshold(user.points),
      recentActions,
      certificatesCount,
      visitsCount,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/actions", requireAuth, upload.single("media"), async (req: AuthedRequest, res, next) => {
  try {
    if (req.user!.role !== "student") {
      res.status(403).json({ message: "Only students can submit actions" });
      return;
    }
    if (!req.file) {
      res.status(400).json({ message: "Media upload is required" });
      return;
    }
    const type = String(req.body.type ?? "").trim();
    if (!type) {
      res.status(400).json({ message: "Action type is required" });
      return;
    }
    const action = await prisma.action.create({
      data: { userId: req.user!.id, type, mediaUrl: `/api/uploads/${req.file.filename}`, points: 0, status: "pending" },
    });
    res.json(action);
  } catch (error) {
    next(error);
  }
});

router.get("/actions/me", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const query = GetMyActionsQueryParams.parse(req.query);
    const actions = await prisma.action.findMany({
      where: { userId: req.user!.id, ...(query.type ? { type: query.type } : {}), ...(query.status ? { status: query.status } : {}) },
      orderBy: { timestamp: "desc" },
    });
    res.json(actions);
  } catch (error) {
    next(error);
  }
});

router.get("/actions/:id", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const action = await prisma.action.findUniqueOrThrow({ where: { id: req.params.id } });
    if (req.user!.role !== "admin" && action.userId !== req.user!.id) {
      res.status(403).json({ message: "You cannot view this action" });
      return;
    }
    res.json(action);
  } catch (error) {
    next(error);
  }
});

router.post("/profile/picture", requireAuth, upload.single("file"), async (req: AuthedRequest, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ message: "Profile image is required" });
      return;
    }
    const user = await prisma.user.update({ where: { id: req.user!.id }, data: { profilePic: `/api/uploads/${req.file.filename}` } });
    res.json(publicUser(user));
  } catch (error) {
    next(error);
  }
});

router.get("/profile/:id", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    if (req.user!.role !== "admin" && req.params.id !== req.user!.id) {
      res.status(403).json({ message: "You cannot view this profile" });
      return;
    }
    const query = GetProfileQueryParams.parse(req.query);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.params.id } });
    const [actions, certificates, industrialVisits, rank] = await Promise.all([
      prisma.action.findMany({ where: { userId: user.id, ...(query.type ? { type: query.type } : {}), ...(query.status ? { status: query.status } : {}) }, orderBy: { timestamp: "desc" } }),
      prisma.certificate.findMany({ where: { userId: user.id }, orderBy: { issuedAt: "desc" } }),
      prisma.industrialVisit.findMany({ where: { userId: user.id }, orderBy: { visitDate: "desc" } }),
      rankForUser(user.id),
    ]);
    res.json({ user: publicUser(user), rank, actions, certificates, industrialVisits });
  } catch (error) {
    next(error);
  }
});

router.get("/leaderboard", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { period } = GetLeaderboardQueryParams.parse(req.query);
    const students = await prisma.user.findMany({ where: { role: "student" }, orderBy: [{ points: "desc" }, { createdAt: "asc" }] });
    const since = sinceForPeriod(period);
    let rows = students.map((user) => ({ user, points: user.points }));
    if (since) {
      const sums = await prisma.action.groupBy({ by: ["userId"], where: { status: "approved", timestamp: { gte: since } }, _sum: { points: true } });
      const map = new Map(sums.map((row) => [row.userId, row._sum.points ?? 0]));
      rows = students.map((user) => ({ user, points: map.get(user.id) ?? 0 }));
    }
    const entries = rows.sort((a, b) => b.points - a.points).map((row, index) => ({ rank: index + 1, user: publicUser(row.user), points: row.points, isCurrentUser: row.user.id === req.user!.id }));
    res.json({ period, entries });
  } catch (error) {
    next(error);
  }
});

router.get("/admin/students", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const students = await prisma.user.findMany({ where: { role: "student" }, orderBy: { createdAt: "desc" } });
    res.json(students.map(publicUser));
  } catch (error) {
    next(error);
  }
});

router.get("/admin/actions", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const query = GetAdminActionsQueryParams.parse(req.query);
    const actions = await prisma.action.findMany({ where: query.status ? { status: query.status } : {}, include: { user: true }, orderBy: { timestamp: "desc" } });
    res.json(actions.map((action) => ({ ...action, user: publicUser(action.user) })));
  } catch (error) {
    next(error);
  }
});

router.patch("/admin/actions/:id/approve", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const action = await prisma.action.findUniqueOrThrow({ where: { id: req.params.id } });
    const parsed = req.body && Object.keys(req.body).length ? req.body : {};
    const points = Number(parsed.points) > 0 ? Number(parsed.points) : pointsForAction(action.type);
    const updated = await prisma.$transaction(async (tx) => {
      if (action.status !== "approved") {
        await tx.user.update({ where: { id: action.userId }, data: { points: { increment: points } } });
      }
      return tx.action.update({ where: { id: action.id }, data: { status: "approved", points, reviewNote: parsed.note ?? null } });
    });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

router.patch("/admin/actions/:id/reject", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const action = await prisma.action.findUniqueOrThrow({ where: { id: req.params.id } });
    const parsed = req.body && Object.keys(req.body).length ? req.body : {};
    const updated = await prisma.$transaction(async (tx) => {
      if (action.status === "approved") {
        await tx.user.update({ where: { id: action.userId }, data: { points: { decrement: action.points } } });
      }
      return tx.action.update({ where: { id: action.id }, data: { status: "rejected", points: 0, reviewNote: parsed.note ?? null } });
    });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

router.post("/admin/contests", requireAuth, requireAdmin, async (req: AuthedRequest, res, next) => {
  try {
    const body = CreateContestBody.parse(req.body);
    const contest = await prisma.contest.create({ data: { ...body, adminId: req.user!.id, startDate: new Date(body.startDate), endDate: new Date(body.endDate) } });
    res.json(contest);
  } catch (error) {
    next(error);
  }
});

router.get("/contests", requireAuth, async (_req, res, next) => {
  try {
    const contests = await prisma.contest.findMany({ orderBy: { createdAt: "desc" } });
    res.json(contests);
  } catch (error) {
    next(error);
  }
});

router.get("/contests/:id", requireAuth, async (req, res, next) => {
  try {
    const contest = await prisma.contest.findUniqueOrThrow({ where: { id: req.params.id }, include: { participants: { include: { user: true } }, winners: true } });
    res.json({ ...contest, participants: contest.participants.map((participant) => publicUser(participant.user)), winners: contest.winners });
  } catch (error) {
    next(error);
  }
});

router.post("/contests/:id/join", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    if (req.user!.role !== "student") {
      res.status(403).json({ message: "Only students can join contests" });
      return;
    }
    const participant = await prisma.contestParticipant.upsert({
      where: { contestId_userId: { contestId: req.params.id, userId: req.user!.id } },
      update: {},
      create: { contestId: req.params.id, userId: req.user!.id },
    });
    res.json(participant);
  } catch (error) {
    next(error);
  }
});

router.post("/admin/contests/:id/select-winners", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = SelectContestWinnersBody.parse(req.body);
    const winners = await prisma.$transaction(body.winners.map((winner) => prisma.contestWinner.create({ data: { contestId: req.params.id, userId: winner.userId, prize: winner.prize } })));
    res.json(winners);
  } catch (error) {
    next(error);
  }
});

router.post("/admin/award-certificate", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = AwardCertificateBody.parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: body.userId } });
    const threshold = body.level === "Bronze" ? 500 : body.level === "Silver" ? 1000 : 2000;
    if (user.points < threshold) {
      res.status(400).json({ message: `${body.level} requires ${threshold} points` });
      return;
    }
    const certificate = await prisma.certificate.create({ data: body });
    res.json(certificate);
  } catch (error) {
    next(error);
  }
});

router.post("/admin/award-industrial-visit", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = AwardIndustrialVisitBody.parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: body.userId } });
    if (user.points < 3000) {
      res.status(400).json({ message: "Industrial visit eligibility requires 3000 points" });
      return;
    }
    const visit = await prisma.industrialVisit.create({ data: { ...body, visitDate: new Date(body.visitDate) } });
    res.json(visit);
  } catch (error) {
    next(error);
  }
});

router.get("/me/certificates", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const certificates = await prisma.certificate.findMany({ where: { userId: req.user!.id }, orderBy: { issuedAt: "desc" } });
    res.json(certificates);
  } catch (error) {
    next(error);
  }
});

router.get("/me/industrial-visits", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const visits = await prisma.industrialVisit.findMany({ where: { userId: req.user!.id }, orderBy: { visitDate: "desc" } });
    res.json(visits);
  } catch (error) {
    next(error);
  }
});

export default router;
