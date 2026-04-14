import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { Link, Route, Switch, Router as WouterRouter, useLocation, useParams } from "wouter";
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { create } from "zustand";
import { z } from "zod";
import { jsPDF } from "jspdf";
import confetti from "canvas-confetti";
import {
  Award,
  Bike,
  CalendarDays,
  Check,
  Crown,
  FileText,
  Leaf,
  LogOut,
  Medal,
  Moon,
  Plus,
  Recycle,
  Share2,
  ShieldCheck,
  Sparkles,
  Sprout,
  Sun,
  Trophy,
  Upload,
  UserRound,
  Users,
  Waves,
  Zap,
} from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { toast } from "@/hooks/use-toast";
import NotFound from "@/pages/not-found";

type Role = "student" | "admin";
type Status = "pending" | "approved" | "rejected";
type User = { id: string; name: string; email: string; role: Role; points: number; profilePic?: string | null; createdAt: string };
type Action = { id: string; userId: string; type: string; mediaUrl: string; points: number; status: Status; timestamp: string; reviewNote?: string | null };
type ActionWithUser = Action & { user: User };
type Certificate = { id: string; userId: string; title: string; level: "Bronze" | "Silver" | "Gold"; issuedAt: string };
type Visit = { id: string; userId: string; companyName: string; visitDate: string; status: string };
type Contest = { id: string; adminId: string; title: string; description: string; startDate: string; endDate: string; rules: string; reward: string; createdAt: string };
type ContestDetails = Contest & { participants: User[]; winners: { id: string; userId: string; prize: string; selectedAt: string }[] };
type DashboardSummary = { user: User; weeklyPoints: number; certificateProgress: number; nextThreshold: number; recentActions: Action[]; certificatesCount: number; visitsCount: number };
type Profile = { user: User; rank: number; actions: Action[]; certificates: Certificate[]; industrialVisits: Visit[] };

type AuthState = {
  token: string | null;
  user: User | null;
  setAuth: (token: string, user: User) => void;
  setUser: (user: User) => void;
  logout: () => void;
};

const useAuth = create<AuthState>((set) => ({
  token: localStorage.getItem("campus-token"),
  user: localStorage.getItem("campus-user") ? JSON.parse(localStorage.getItem("campus-user") || "null") : null,
  setAuth: (token, user) => {
    localStorage.setItem("campus-token", token);
    localStorage.setItem("campus-user", JSON.stringify(user));
    set({ token, user });
  },
  setUser: (user) => {
    localStorage.setItem("campus-user", JSON.stringify(user));
    set({ user });
  },
  logout: () => {
    localStorage.removeItem("campus-token");
    localStorage.removeItem("campus-user");
    set({ token: null, user: null });
  },
}));

const queryClient = new QueryClient();
const actionPoints: Record<string, number> = {
  "Waste Recycling": 50,
  "Tree Plantation": 120,
  "Bicycle/Walking Commute": 40,
  "Electricity Saving Proof": 60,
  "Plastic Cleanup Drive": 90,
  "Water Conservation": 70,
};

const actionCards = [
  { type: "Waste Recycling", icon: Recycle, detail: "Submit proof of segregated or recycled campus waste." },
  { type: "Tree Plantation", icon: Sprout, detail: "Upload planting or campus greening evidence." },
  { type: "Bicycle/Walking Commute", icon: Bike, detail: "Show a low-carbon commute proof." },
  { type: "Electricity Saving Proof", icon: Zap, detail: "Document energy-saving behavior or evidence." },
  { type: "Plastic Cleanup Drive", icon: Leaf, detail: "Share cleanup media from a plastic reduction drive." },
  { type: "Water Conservation", icon: Waves, detail: "Submit conservation proof from campus activity." },
];

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = useAuth.getState().token;
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`/api${path}`, { ...options, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(data?.message || "Request failed");
  return data as T;
}

function useDarkMode() {
  const [dark, setDark] = useState(localStorage.getItem("campus-theme") === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("campus-theme", dark ? "dark" : "light");
  }, [dark]);
  return { dark, setDark };
}

function PageShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();
  const { dark, setDark } = useDarkMode();
  const studentLinks = [
    ["/dashboard", "Dashboard"],
    ["/leaderboard", "Leaderboard"],
    ["/contests", "Contests"],
    ["/profile", "Profile"],
  ];
  const adminLinks = [
    ["/admin", "Admin"],
    ["/admin/students", "Students"],
    ["/admin/actions", "Actions"],
    ["/admin/contests", "Contests"],
    ["/admin/benefits", "Benefits"],
  ];
  const links = user?.role === "admin" ? adminLinks : studentLinks;
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,.18),transparent_34%),linear-gradient(135deg,hsl(var(--background)),#eefdf7)] text-foreground dark:bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,.18),transparent_34%),linear-gradient(135deg,#071512,#0d1f1a)]">
      <header className="sticky top-0 z-30 border-b border-emerald-100/70 bg-white/80 backdrop-blur-xl dark:border-emerald-900/60 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <Link href={user?.role === "admin" ? "/admin" : "/dashboard"} className="flex items-center gap-2 font-black tracking-tight text-emerald-700 dark:text-emerald-300">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30"><Leaf size={22} /></span>
            <span className="hidden sm:inline">Campus Sustain</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {links.map(([href, label]) => <Link key={href} href={href} className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950">{label}</Link>)}
          </nav>
          <div className="flex items-center gap-2">
            <button onClick={() => setDark(!dark)} className="rounded-full border border-emerald-100 bg-white p-2 shadow-sm transition hover:scale-105 dark:border-emerald-900 dark:bg-slate-900">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
            {user && <button onClick={() => { logout(); setLocation("/login"); }} className="rounded-full bg-slate-900 px-3 py-2 text-sm font-bold text-white transition hover:bg-emerald-700 dark:bg-emerald-600"><LogOut size={16} className="inline" /> <span className="hidden sm:inline">Logout</span></button>}
          </div>
        </div>
        {user && <div className="flex gap-2 overflow-x-auto px-4 pb-3 md:hidden">{links.map(([href, label]) => <Link key={href} href={href} className="shrink-0 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{label}</Link>)}</div>}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}

function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
  const { token, user } = useAuth();
  const [, setLocation] = useLocation();
  useEffect(() => {
    if (!token) setLocation("/login");
    else if (role && user?.role !== role) setLocation(user?.role === "admin" ? "/admin" : "/dashboard");
  }, [token, user, role, setLocation]);
  if (!token || (role && user?.role !== role)) return <PageShell><LoadingGrid /></PageShell>;
  return <PageShell>{children}</PageShell>;
}

function LoadingGrid() {
  return <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-40 animate-pulse rounded-3xl bg-white/70 shadow-sm dark:bg-slate-900/70" />)}</div>;
}

function StatusBadge({ status }: { status: Status }) {
  const colors = status === "approved" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : status === "rejected" ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
  return <span className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wide ${colors}`}>{status}</span>;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function AuthPage({ mode }: { mode: "login" | "register" }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "student" as Role });
  const [, setLocation] = useLocation();
  const { setAuth } = useAuth();
  const schema = mode === "register" ? z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(6), role: z.enum(["student", "admin"]) }) : z.object({ email: z.string().email(), password: z.string().min(1), role: z.enum(["student", "admin"]) });
  const mutation = useMutation({
    mutationFn: async () => api<{ token: string; user: User }>(`/auth/${mode}`, { method: "POST", body: JSON.stringify(schema.parse(form)) }),
    onSuccess: ({ token, user }) => {
      setAuth(token, user);
      toast({ title: mode === "login" ? "Welcome back" : "Account created", description: `Signed in as ${user.role}` });
      setLocation(user.role === "admin" ? "/admin" : "/dashboard");
    },
    onError: (error) => toast({ title: "Authentication failed", description: String(error.message), variant: "destructive" }),
  });
  return (
    <PageShell>
      <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[1.1fr_.9fr] md:items-center">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="rounded-[2rem] bg-emerald-600 p-8 text-white shadow-2xl shadow-emerald-500/30">
          <p className="mb-4 inline-flex rounded-full bg-white/15 px-4 py-2 text-sm font-bold">Gamified sustainability platform</p>
          <h1 className="text-4xl font-black tracking-tight sm:text-6xl">Turn campus impact into points, proof, and recognition.</h1>
          <p className="mt-5 text-lg text-emerald-50">Students submit real sustainability actions. Admins approve proof, award points, issue certificates, and unlock industrial visit opportunities.</p>
        </motion.div>
        <motion.form initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} onSubmit={(e: FormEvent) => { e.preventDefault(); mutation.mutate(); }} className="rounded-[2rem] border border-emerald-100 bg-white p-6 shadow-xl dark:border-emerald-900 dark:bg-slate-950">
          <h2 className="text-2xl font-black">{mode === "login" ? "Login" : "Create account"}</h2>
          <p className="mt-1 text-sm text-slate-500">Use student or admin role-based access.</p>
          <div className="mt-6 grid gap-4">
            {mode === "register" && <input className="input" placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
            <input className="input" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input className="input" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}><option value="student">Student Login</option><option value="admin">Admin Login</option></select>
            <button disabled={mutation.isPending} className="btn-primary">{mutation.isPending ? "Please wait..." : mode === "login" ? "Secure login" : "Register securely"}</button>
          </div>
          <p className="mt-5 text-sm text-slate-500">{mode === "login" ? "Need an account?" : "Already registered?"} <Link href={mode === "login" ? "/register" : "/login"} className="font-bold text-emerald-700">{mode === "login" ? "Register" : "Login"}</Link></p>
          <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">Seeded admin: admin@campus.edu / Admin@1234</p>
        </motion.form>
      </div>
    </PageShell>
  );
}

function Dashboard() {
  const [why, setWhy] = useState(false);
  const [, setLocation] = useLocation();
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: () => api<DashboardSummary>("/dashboard/me") });
  if (isLoading) return <LoadingGrid />;
  if (!data) return null;
  return (
    <div className="space-y-8">
      <section className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-sm font-bold uppercase tracking-wider text-emerald-600">Student dashboard</p><h1 className="mt-2 text-3xl font-black">Welcome, {data.user.name}</h1><p className="mt-2 text-slate-500">Submit real campus actions and wait for admin approval before points are credited.</p></div>
            <div className="rounded-3xl bg-amber-100 px-5 py-4 text-center text-amber-900 shadow-lg shadow-amber-200/60"><p className="text-xs font-black uppercase">Total points</p><p className="text-3xl font-black">{data.user.points}</p></div>
          </div>
          <div className="mt-6"><div className="mb-2 flex justify-between text-sm font-bold"><span>Weekly points</span><span>{data.weeklyPoints}</span></div><div className="h-4 overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, data.weeklyPoints)}%` }} /></div></div>
          <div className="mt-6 flex flex-wrap gap-3"><button onClick={() => setLocation("/certificates")} className="btn-soft">Certificates <b>{data.certificatesCount}</b></button><button onClick={() => setLocation("/industrial-visits")} className="btn-soft">Industrial Visits <b>{data.visitsCount}</b></button><button onClick={() => setLocation("/leaderboard")} className="btn-soft">Leaderboard</button><button onClick={() => setWhy(true)} className="btn-soft">Why use this app?</button></div>
        </motion.div>
        <div className="rounded-[2rem] bg-slate-900 p-6 text-white shadow-xl"><p className="font-black text-emerald-300">Next benefit progress</p><p className="mt-3 text-4xl font-black">{data.certificateProgress}%</p><p className="mt-2 text-sm text-slate-300">Next threshold: {data.nextThreshold} points</p><div className="mt-5 h-4 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-amber-300" style={{ width: `${data.certificateProgress}%` }} /></div><p className="mt-5 text-sm text-slate-300">500 Bronze, 1000 Silver, 2000 Gold, 3000 industrial visit eligible.</p></div>
      </section>
      <section><h2 className="mb-4 text-2xl font-black">Choose an action</h2><div className="grid justify-center gap-5 sm:grid-cols-2 xl:grid-cols-3">{actionCards.map((card, index) => <motion.button key={card.type} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .04 }} whileHover={{ scale: 1.04, boxShadow: "0 24px 70px rgba(16,185,129,.28)" }} onClick={() => setLocation(`/upload/${encodeURIComponent(card.type)}`)} className="h-[200px] w-[280px] rounded-[2rem] border border-emerald-100 bg-white p-5 text-left shadow-lg transition dark:border-emerald-900 dark:bg-slate-950"><card.icon className="text-emerald-600" size={34} /><h3 className="mt-5 text-xl font-black">{card.type}</h3><p className="mt-2 text-sm text-slate-500">{card.detail}</p><p className="mt-4 font-black text-amber-500">Preview: {actionPoints[card.type]} pts</p></motion.button>)}</div></section>
      <section className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><h2 className="text-2xl font-black">Recent activities</h2><div className="mt-4 grid gap-3">{data.recentActions.length === 0 ? <Empty text="No submissions yet. Your real actions will appear here after upload." /> : data.recentActions.map((action) => <Link key={action.id} href={`/actions/${action.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-4 transition hover:border-emerald-300 hover:bg-emerald-50/60 dark:border-slate-800 dark:hover:bg-emerald-950/30"><div><p className="font-black">{action.type}</p><p className="text-sm text-slate-500">{formatDate(action.timestamp)}</p></div><div className="flex items-center gap-3"><span className="font-black text-amber-500">{action.points} pts</span><StatusBadge status={action.status} /></div></Link>)}</div></section>
      <AnimatePresence>{why && <Modal onClose={() => setWhy(false)} title="Why use this app?"><div className="grid gap-4 md:grid-cols-2"><Benefit title="Societal Benefits" items={["Cleaner campus", "Reduced carbon footprint", "Sustainability awareness", "Community impact"]} /><Benefit title="Student Benefits" items={["Certificates", "Industrial visits", "Recognition", "Resume value", "Internship opportunities"]} /></div></Modal>}</AnimatePresence>
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4"><motion.div initial={{ scale: .92, y: 18 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .92, y: 18 }} className="max-w-2xl rounded-[2rem] bg-white p-6 shadow-2xl dark:bg-slate-950"><div className="flex items-center justify-between gap-4"><h2 className="text-2xl font-black">{title}</h2><button onClick={onClose} className="btn-soft">Close</button></div><div className="mt-5">{children}</div></motion.div></motion.div>;
}

function Benefit({ title, items }: { title: string; items: string[] }) {
  return <div className="rounded-3xl bg-emerald-50 p-5 dark:bg-emerald-950/40"><h3 className="font-black text-emerald-700 dark:text-emerald-300">{title}</h3><ul className="mt-3 space-y-2">{items.map((item) => <li key={item} className="flex gap-2 text-sm"><Check size={16} className="text-emerald-600" />{item}</li>)}</ul></div>;
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-3xl border border-dashed border-emerald-200 bg-emerald-50/60 p-8 text-center font-semibold text-slate-500 dark:border-emerald-900 dark:bg-emerald-950/20">{text}</div>;
}

function UploadPage() {
  const params = useParams<{ type: string }>();
  const type = decodeURIComponent(params.type || "Waste Recycling");
  const [file, setFile] = useState<File | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async () => {
      const body = new FormData();
      body.set("type", type);
      if (file) body.set("media", file);
      return api<Action>("/actions", { method: "POST", body });
    },
    onSuccess: (action) => { setSuccessId(action.id); qc.invalidateQueries({ queryKey: ["dashboard"] }); toast({ title: "Submitted for review", description: "Points will be credited after admin approval." }); },
    onError: (error) => toast({ title: "Upload failed", description: error.message, variant: "destructive" }),
  });
  if (successId) return <div className="mx-auto max-w-xl rounded-[2rem] bg-white p-8 text-center shadow-xl dark:bg-slate-950"><ShieldCheck className="mx-auto text-emerald-600" size={58} /><h1 className="mt-4 text-3xl font-black">Submission received</h1><p className="mt-2 text-slate-500">Your action is pending. The preview points are awarded only when admin approves it.</p><div className="mt-6 flex justify-center gap-3"><button onClick={() => setLocation(`/actions/${successId}`)} className="btn-primary">View details</button><button onClick={() => setLocation("/dashboard")} className="btn-soft">Dashboard</button></div></div>;
  return <div className="mx-auto max-w-2xl rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><h1 className="text-3xl font-black">Upload proof</h1><p className="mt-2 text-slate-500">{type}</p><div className="mt-6 rounded-3xl bg-amber-50 p-5 text-amber-900"><p className="text-sm font-black uppercase">Points preview</p><p className="text-4xl font-black">{actionPoints[type] ?? 25}</p><p className="text-sm font-semibold">Stored as pending until admin approval.</p></div><label className="mt-6 grid cursor-pointer place-items-center rounded-3xl border-2 border-dashed border-emerald-200 p-10 text-center transition hover:bg-emerald-50 dark:border-emerald-900 dark:hover:bg-emerald-950/30"><Upload className="text-emerald-600" /><span className="mt-3 font-black">{file ? file.name : "Choose image or video"}</span><input type="file" accept="image/*,video/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label><button disabled={!file || mutation.isPending} onClick={() => mutation.mutate()} className="btn-primary mt-6 w-full">{mutation.isPending ? "Submitting..." : "Submit action"}</button></div>;
}

function ActionDetail() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useQuery({ queryKey: ["action", id], queryFn: () => api<Action>(`/actions/${id}`), enabled: !!id });
  if (isLoading) return <LoadingGrid />;
  if (!data) return null;
  const isVideo = data.mediaUrl.match(/\.(mp4|mov|webm|avi)$/i);
  return <div className="mx-auto max-w-3xl rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-black">{data.type}</h1><p className="text-slate-500">{formatDate(data.timestamp)}</p></div><StatusBadge status={data.status} /></div><div className="mt-6 overflow-hidden rounded-3xl bg-slate-100 dark:bg-slate-900">{isVideo ? <video controls src={data.mediaUrl} className="max-h-[520px] w-full" /> : <img src={data.mediaUrl} className="max-h-[520px] w-full object-contain" />}</div><div className="mt-5 grid gap-4 sm:grid-cols-2"><Stat label="Points credited" value={data.points} /><Stat label="Review note" value={data.reviewNote || "No note"} /></div></div>;
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return <div className="rounded-3xl bg-emerald-50 p-5 dark:bg-emerald-950/30"><p className="text-xs font-black uppercase text-emerald-700 dark:text-emerald-300">{label}</p><p className="mt-2 text-2xl font-black">{value}</p></div>;
}

function ProfilePage() {
  const { user, setUser } = useAuth();
  const [filters, setFilters] = useState({ type: "", status: "" });
  const query = new URLSearchParams();
  if (filters.type) query.set("type", filters.type);
  if (filters.status) query.set("status", filters.status);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["profile", user?.id, filters], queryFn: () => api<Profile>(`/profile/${user!.id}?${query}`), enabled: !!user });
  const uploadPic = useMutation({ mutationFn: async (file: File) => { const body = new FormData(); body.set("file", file); return api<User>("/profile/picture", { method: "POST", body }); }, onSuccess: (u) => { setUser(u); refetch(); toast({ title: "Profile picture updated" }); } });
  if (isLoading) return <LoadingGrid />;
  if (!data) return null;
  const exportPdf = () => { const doc = new jsPDF(); doc.setFontSize(18); doc.text("Campus Sustainability Profile", 14, 18); doc.setFontSize(11); doc.text(`Name: ${data.user.name}`, 14, 32); doc.text(`Email: ${data.user.email}`, 14, 40); doc.text(`Total points: ${data.user.points}`, 14, 48); doc.text(`Certificates: ${data.certificates.map(c => `${c.level} ${c.title}`).join(", ") || "None"}`, 14, 58, { maxWidth: 180 }); doc.text(`Industrial visits: ${data.industrialVisits.map(v => v.companyName).join(", ") || "None"}`, 14, 76, { maxWidth: 180 }); doc.text("Recent actions:", 14, 94); data.actions.slice(0, 8).forEach((a, i) => doc.text(`${i + 1}. ${a.type} - ${a.status} - ${a.points} pts`, 18, 104 + i * 8)); doc.save("campus-profile-summary.pdf"); };
  return <div className="space-y-6"><section className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><div className="flex flex-wrap items-center gap-5"><img src={data.user.profilePic || `https://ui-avatars.com/api/?name=${encodeURIComponent(data.user.name)}&background=10B981&color=fff`} className="h-24 w-24 rounded-3xl object-cover" /><div className="flex-1"><h1 className="text-3xl font-black">{data.user.name}</h1><p className="text-slate-500">{data.user.email}</p><div className="mt-3 flex flex-wrap gap-3"><Stat label="Total points" value={data.user.points} /><Stat label="Rank" value={data.rank || "Unranked"} /></div></div><label className="btn-soft cursor-pointer">Upload profile pic<input type="file" className="hidden" accept="image/*" onChange={(e) => e.target.files?.[0] && uploadPic.mutate(e.target.files[0])} /></label><button className="btn-primary" onClick={exportPdf}>Export PDF</button></div></section><section className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-black">Action history</h2><div className="flex gap-2"><select className="input py-2" value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}><option value="">All types</option>{actionCards.map(a => <option key={a.type}>{a.type}</option>)}</select><select className="input py-2" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All status</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div></div><ActivityList actions={data.actions} /></section><BenefitLists certificates={data.certificates} visits={data.industrialVisits} /></div>;
}

function ActivityList({ actions }: { actions: Action[] }) {
  return <div className="mt-4 grid gap-3">{actions.length === 0 ? <Empty text="No matching real actions found." /> : actions.map(a => <Link key={a.id} href={`/actions/${a.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-4 dark:border-slate-800"><div><p className="font-black">{a.type}</p><p className="text-sm text-slate-500">{formatDate(a.timestamp)}</p></div><div className="flex items-center gap-3"><b className="text-amber-500">{a.points} pts</b><StatusBadge status={a.status} /></div></Link>)}</div>;
}

function BenefitLists({ certificates, visits }: { certificates: Certificate[]; visits: Visit[] }) {
  return <div className="grid gap-6 lg:grid-cols-2"><section className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><h2 className="text-2xl font-black">Earned certificates</h2><div className="mt-4 grid gap-3">{certificates.length === 0 ? <Empty text="No certificates awarded yet." /> : certificates.map(c => <div key={c.id} className="rounded-3xl bg-amber-50 p-4 text-amber-900"><b>{c.level} Certificate</b><p>{c.title}</p><p className="text-sm">{formatDate(c.issuedAt)}</p></div>)}</div></section><section className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><h2 className="text-2xl font-black">Industrial visits</h2><div className="mt-4 grid gap-3">{visits.length === 0 ? <Empty text="No industrial visit invites yet." /> : visits.map(v => <div key={v.id} className="rounded-3xl bg-emerald-50 p-4 text-emerald-900"><b>{v.companyName}</b><p>{formatDate(v.visitDate)}</p><p className="text-sm font-bold">{v.status}</p></div>)}</div></section></div>;
}

function CertificatesPage() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({ queryKey: ["certificates"], queryFn: () => api<Certificate[]>("/me/certificates") });
  if (isLoading) return <LoadingGrid />;
  return <div className="space-y-5"><h1 className="text-3xl font-black">Certificates</h1>{!data?.length ? <Empty text="Admin-awarded certificates will appear here." /> : data.map(c => <motion.div key={c.id} whileHover={{ scale: 1.01 }} className="rounded-[2rem] bg-gradient-to-br from-amber-100 to-white p-6 shadow-xl dark:from-amber-950 dark:to-slate-950"><Award className="text-amber-500" /><h2 className="mt-3 text-2xl font-black">{c.level} Certificate</h2><p>{c.title}</p><button className="btn-soft mt-4" onClick={() => navigator.share?.({ title: `${c.level} Certificate`, text: `${user?.name} earned ${c.title}` })}><Share2 size={16} /> Share achievement</button></motion.div>)}</div>;
}

function VisitsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["visits"], queryFn: () => api<Visit[]>("/me/industrial-visits") });
  if (isLoading) return <LoadingGrid />;
  return <div className="space-y-5"><h1 className="text-3xl font-black">Industrial Visit Invites</h1>{!data?.length ? <Empty text="Industrial visit invites are awarded by admins after eligibility." /> : data.map(v => <div key={v.id} className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><CalendarDays className="text-emerald-600" /><h2 className="mt-3 text-2xl font-black">{v.companyName}</h2><p>{formatDate(v.visitDate)}</p><StatusBadge status={v.status as Status} /></div>)}</div>;
}

function LeaderboardPage() {
  const [period, setPeriod] = useState("weekly");
  const { data, isLoading } = useQuery({ queryKey: ["leaderboard", period], queryFn: () => api<{ entries: { rank: number; user: User; points: number; isCurrentUser: boolean }[] }>(`/leaderboard?period=${period}`) });
  if (isLoading) return <LoadingGrid />;
  return <div className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-black">Leaderboard</h1><select className="input py-2" value={period} onChange={(e) => setPeriod(e.target.value)}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="alltime">All-time</option></select></div><div className="mt-6 grid gap-3">{!data?.entries.length ? <Empty text="No student points yet. Real approved actions will rank here." /> : data.entries.map(entry => <div key={entry.user.id} className={`flex items-center justify-between rounded-3xl p-4 ${entry.isCurrentUser ? "bg-emerald-100 ring-2 ring-emerald-400 dark:bg-emerald-950" : "bg-slate-50 dark:bg-slate-900"}`}><div className="flex items-center gap-4"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-900 font-black text-white">{entry.rank}</div><div><p className="font-black">{entry.user.name}</p><p className="text-sm text-slate-500">{entry.user.email}</p></div></div><b className="text-amber-500">{entry.points} pts</b></div>)}</div></div>;
}

function ContestsPage() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({ queryKey: ["contests"], queryFn: () => api<Contest[]>("/contests") });
  const join = useMutation({ mutationFn: (id: string) => api(`/contests/${id}/join`, { method: "POST" }), onSuccess: () => toast({ title: "Contest joined" }), onError: (e) => toast({ title: "Could not join", description: String((e as Error).message), variant: "destructive" }) });
  if (isLoading) return <LoadingGrid />;
  return <div className="space-y-5"><h1 className="text-3xl font-black">Contests</h1>{!data?.length ? <Empty text="No contests yet. Admin-created contests will show here." /> : data.map(c => <div key={c.id} className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><Trophy className="text-amber-500" /><h2 className="mt-3 text-2xl font-black">{c.title}</h2><p className="mt-2 text-slate-500">{c.description}</p><p className="mt-3 text-sm font-bold">{formatDate(c.startDate)} to {formatDate(c.endDate)}</p><div className="mt-4 flex gap-3"><Link className="btn-soft" href={`/contests/${c.id}`}>Details</Link>{user?.role === "student" && <button className="btn-primary" onClick={() => join.mutate(c.id)}>Join</button>}</div></div>)}</div>;
}

function ContestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useQuery({ queryKey: ["contest", id], queryFn: () => api<ContestDetails>(`/contests/${id}`), enabled: !!id });
  if (isLoading) return <LoadingGrid />;
  if (!data) return null;
  return <div className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><h1 className="text-3xl font-black">{data.title}</h1><p className="mt-3 text-slate-500">{data.description}</p><div className="mt-5 grid gap-4 md:grid-cols-2"><Stat label="Reward" value={data.reward} /><Stat label="Participants" value={data.participants.length} /></div><h2 className="mt-6 text-xl font-black">Rules</h2><p className="mt-2 whitespace-pre-wrap text-slate-600 dark:text-slate-300">{data.rules}</p><h2 className="mt-6 text-xl font-black">Results</h2>{data.winners.length === 0 ? <Empty text="No winners selected yet." /> : data.winners.map(w => <div key={w.id} className="mt-3 rounded-2xl bg-amber-50 p-4 text-amber-900">Winner: {w.userId} — {w.prize}</div>)}</div>;
}

function AdminDashboard() {
  const { data: actions } = useQuery({ queryKey: ["admin-actions", "pending"], queryFn: () => api<ActionWithUser[]>("/admin/actions?status=pending") });
  const { data: students } = useQuery({ queryKey: ["students"], queryFn: () => api<User[]>("/admin/students") });
  return <div className="space-y-6"><h1 className="text-3xl font-black">Admin Dashboard</h1><div className="grid gap-4 md:grid-cols-3"><Stat label="Students" value={students?.length ?? "..."} /><Stat label="Pending submissions" value={actions?.length ?? "..."} /><Stat label="Admin tools" value="Active" /></div><AdminActions compact /></div>;
}

function AdminStudents() {
  const { data, isLoading } = useQuery({ queryKey: ["students"], queryFn: () => api<User[]>("/admin/students") });
  if (isLoading) return <LoadingGrid />;
  return <div className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><h1 className="text-3xl font-black">Manage Students</h1><div className="mt-5 grid gap-3">{!data?.length ? <Empty text="Registered students will appear here." /> : data.map(s => <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900"><div><b>{s.name}</b><p className="text-sm text-slate-500">{s.email}</p></div><b className="text-amber-500">{s.points} pts</b></div>)}</div></div>;
}

function AdminActions({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState("pending");
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-actions", status], queryFn: () => api<ActionWithUser[]>(`/admin/actions?${status ? `status=${status}` : ""}`) });
  const approve = useMutation({ mutationFn: (id: string) => api<Action>(`/admin/actions/${id}/approve`, { method: "PATCH", body: JSON.stringify({}) }), onSuccess: () => { confetti({ particleCount: 120, spread: 70 }); qc.invalidateQueries(); toast({ title: "Action approved", description: "Points have been credited." }); } });
  const reject = useMutation({ mutationFn: (id: string) => api<Action>(`/admin/actions/${id}/reject`, { method: "PATCH", body: JSON.stringify({ note: "Rejected by admin" }) }), onSuccess: () => { qc.invalidateQueries(); toast({ title: "Action rejected" }); } });
  if (isLoading) return <LoadingGrid />;
  return <div className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-black">{compact ? "Pending submissions" : "Manage Actions"}</h1>{!compact && <select className="input py-2" value={status} onChange={(e) => setStatus(e.target.value)}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option></select>}</div><div className="mt-5 grid gap-4">{!data?.length ? <Empty text="No submissions found." /> : data.slice(0, compact ? 5 : undefined).map(a => <div key={a.id} className="grid gap-4 rounded-3xl border border-slate-100 p-4 dark:border-slate-800 lg:grid-cols-[160px_1fr_auto]"><img src={a.mediaUrl} className="h-32 w-full rounded-2xl object-cover" /><div><p className="font-black">{a.type}</p><p className="text-sm text-slate-500">{a.user.name} · {formatDate(a.timestamp)}</p><StatusBadge status={a.status} /></div><div className="flex items-center gap-2"><button className="btn-primary" onClick={() => approve.mutate(a.id)}>Approve</button><button className="btn-danger" onClick={() => reject.mutate(a.id)}>Reject</button></div></div>)}</div></div>;
}

function AdminContests() {
  const [form, setForm] = useState({ title: "", description: "", startDate: "", endDate: "", rules: "", reward: "" });
  const qc = useQueryClient();
  const createContest = useMutation({ mutationFn: () => api<Contest>("/admin/contests", { method: "POST", body: JSON.stringify({ ...form, startDate: new Date(form.startDate).toISOString(), endDate: new Date(form.endDate).toISOString() }) }), onSuccess: () => { setForm({ title: "", description: "", startDate: "", endDate: "", rules: "", reward: "" }); qc.invalidateQueries({ queryKey: ["contests"] }); toast({ title: "Contest created" }); } });
  const { data } = useQuery({ queryKey: ["contests"], queryFn: () => api<Contest[]>("/contests") });
  return <div className="grid gap-6 lg:grid-cols-[420px_1fr]"><form onSubmit={(e) => { e.preventDefault(); createContest.mutate(); }} className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><h1 className="text-2xl font-black">Create Contest</h1><div className="mt-4 grid gap-3"><input className="input" placeholder="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /><textarea className="input" placeholder="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /><input className="input" type="datetime-local" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} /><input className="input" type="datetime-local" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} /><textarea className="input" placeholder="Rules" value={form.rules} onChange={e => setForm({ ...form, rules: e.target.value })} /><input className="input" placeholder="Reward points / prizes" value={form.reward} onChange={e => setForm({ ...form, reward: e.target.value })} /><button className="btn-primary">Create contest</button></div></form><div className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><h2 className="text-2xl font-black">Contest Management</h2><div className="mt-4 grid gap-3">{!data?.length ? <Empty text="No contests created yet." /> : data.map(c => <ContestWinnerTool key={c.id} contest={c} />)}</div></div></div>;
}

function ContestWinnerTool({ contest }: { contest: Contest }) {
  const [userId, setUserId] = useState("");
  const [prize, setPrize] = useState(contest.reward);
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["contest", contest.id], queryFn: () => api<ContestDetails>(`/contests/${contest.id}`) });
  const select = useMutation({ mutationFn: () => api(`/admin/contests/${contest.id}/select-winners`, { method: "POST", body: JSON.stringify({ winners: [{ userId, prize }] }) }), onSuccess: () => { qc.invalidateQueries(); toast({ title: "Winner selected" }); } });
  return <div className="rounded-3xl bg-slate-50 p-4 dark:bg-slate-900"><b>{contest.title}</b><div className="mt-3 flex flex-wrap gap-2"><select className="input py-2" value={userId} onChange={e => setUserId(e.target.value)}><option value="">Select participant</option>{data?.participants.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><input className="input py-2" value={prize} onChange={e => setPrize(e.target.value)} /><button className="btn-primary" disabled={!userId} onClick={() => select.mutate()}>Select winner</button></div></div>;
}

function AdminBenefits() {
  const { data: students } = useQuery({ queryKey: ["students"], queryFn: () => api<User[]>("/admin/students") });
  const [cert, setCert] = useState({ userId: "", title: "Campus Sustainability Achievement", level: "Bronze" });
  const [visit, setVisit] = useState({ userId: "", companyName: "", visitDate: "", status: "invited" });
  const awardCert = useMutation({ mutationFn: () => api("/admin/award-certificate", { method: "POST", body: JSON.stringify(cert) }), onSuccess: () => toast({ title: "Certificate awarded" }), onError: e => toast({ title: "Award failed", description: (e as Error).message, variant: "destructive" }) });
  const awardVisit = useMutation({ mutationFn: () => api("/admin/award-industrial-visit", { method: "POST", body: JSON.stringify({ ...visit, visitDate: new Date(visit.visitDate).toISOString() }) }), onSuccess: () => toast({ title: "Industrial visit awarded" }), onError: e => toast({ title: "Award failed", description: (e as Error).message, variant: "destructive" }) });
  return <div className="grid gap-6 lg:grid-cols-2"><form onSubmit={(e) => { e.preventDefault(); awardCert.mutate(); }} className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><Medal className="text-amber-500" /><h1 className="mt-3 text-2xl font-black">Award Certificate</h1><div className="mt-4 grid gap-3"><StudentSelect students={students} value={cert.userId} onChange={userId => setCert({ ...cert, userId })} /><input className="input" value={cert.title} onChange={e => setCert({ ...cert, title: e.target.value })} /><select className="input" value={cert.level} onChange={e => setCert({ ...cert, level: e.target.value })}><option>Bronze</option><option>Silver</option><option>Gold</option></select><button className="btn-primary">Award certificate</button></div></form><form onSubmit={(e) => { e.preventDefault(); awardVisit.mutate(); }} className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><Crown className="text-emerald-600" /><h1 className="mt-3 text-2xl font-black">Award Industrial Visit</h1><div className="mt-4 grid gap-3"><StudentSelect students={students} value={visit.userId} onChange={userId => setVisit({ ...visit, userId })} /><input className="input" placeholder="Company name" value={visit.companyName} onChange={e => setVisit({ ...visit, companyName: e.target.value })} /><input className="input" type="datetime-local" value={visit.visitDate} onChange={e => setVisit({ ...visit, visitDate: e.target.value })} /><input className="input" value={visit.status} onChange={e => setVisit({ ...visit, status: e.target.value })} /><button className="btn-primary">Award visit</button></div></form></div>;
}

function StudentSelect({ students, value, onChange }: { students?: User[]; value: string; onChange: (id: string) => void }) {
  return <select className="input" value={value} onChange={e => onChange(e.target.value)}><option value="">Select student</option>{students?.map(s => <option key={s.id} value={s.id}>{s.name} · {s.points} pts</option>)}</select>;
}

function AdminProfile() {
  const { user } = useAuth();
  return <div className="rounded-[2rem] bg-white p-6 shadow-xl dark:bg-slate-950"><UserRound className="text-emerald-600" /><h1 className="mt-3 text-3xl font-black">Admin Profile</h1><p className="mt-2 text-slate-500">{user?.name} · {user?.email}</p><div className="mt-5 grid gap-4 md:grid-cols-3"><Stat label="Review actions" value={<FileText />} /><Stat label="Manage students" value={<Users />} /><Stat label="Award benefits" value={<Award />} /></div></div>;
}

function Home() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  useEffect(() => setLocation(user ? (user.role === "admin" ? "/admin" : "/dashboard") : "/login"), [user, setLocation]);
  return <PageShell><LoadingGrid /></PageShell>;
}

function Router() {
  return <Switch><Route path="/" component={Home} /><Route path="/login">{() => <AuthPage mode="login" />}</Route><Route path="/register">{() => <AuthPage mode="register" />}</Route><Route path="/dashboard">{() => <RequireAuth role="student"><Dashboard /></RequireAuth>}</Route><Route path="/upload/:type">{() => <RequireAuth role="student"><UploadPage /></RequireAuth>}</Route><Route path="/actions/:id">{() => <RequireAuth><ActionDetail /></RequireAuth>}</Route><Route path="/profile">{() => <RequireAuth role="student"><ProfilePage /></RequireAuth>}</Route><Route path="/certificates">{() => <RequireAuth role="student"><CertificatesPage /></RequireAuth>}</Route><Route path="/industrial-visits">{() => <RequireAuth role="student"><VisitsPage /></RequireAuth>}</Route><Route path="/leaderboard">{() => <RequireAuth role="student"><LeaderboardPage /></RequireAuth>}</Route><Route path="/contests">{() => <RequireAuth><ContestsPage /></RequireAuth>}</Route><Route path="/contests/:id">{() => <RequireAuth><ContestDetailPage /></RequireAuth>}</Route><Route path="/admin">{() => <RequireAuth role="admin"><AdminDashboard /></RequireAuth>}</Route><Route path="/admin/students">{() => <RequireAuth role="admin"><AdminStudents /></RequireAuth>}</Route><Route path="/admin/actions">{() => <RequireAuth role="admin"><AdminActions /></RequireAuth>}</Route><Route path="/admin/contests">{() => <RequireAuth role="admin"><AdminContests /></RequireAuth>}</Route><Route path="/admin/benefits">{() => <RequireAuth role="admin"><AdminBenefits /></RequireAuth>}</Route><Route path="/admin/profile">{() => <RequireAuth role="admin"><AdminProfile /></RequireAuth>}</Route><Route component={NotFound} /></Switch>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
