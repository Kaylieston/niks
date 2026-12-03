"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { announceAccountChange } from "@/lib/account-events";
import { authClient } from "@/lib/auth-client";
import { haptic } from "@/lib/haptics";
import { LangProvider, useI18n } from "@/lib/i18n";
import { ThemeProvider, useTheme } from "@/lib/theme";
import type { AppUser } from "@/lib/types";
import { Cat } from "./Mascot";
import { useAccountApi } from "./ui";

export function SignInPageView() {
  return (
    <LangProvider>
      <ThemeProvider>
        <SignInInner />
      </ThemeProvider>
    </LangProvider>
  );
}

export function SignUpPageView() {
  return (
    <LangProvider>
      <ThemeProvider>
        <SignUpInner />
      </ThemeProvider>
    </LangProvider>
  );
}

function AuthShell({ children }: { children: React.ReactNode }) {
  const { lang, setLang } = useI18n();
  const { xmas } = useTheme();
  return (
    <div className="app auth-app">
      <main className="auth-wrap">
        <div className="auth-top">
          <Image className="logo" src="/icons/icon-192.png" alt="Niks" width={40} height={40} unoptimized />
          <div className="grow">
            <div className="sub">Niks{xmas ? " 🎄" : " 🌸"}</div>
          </div>
          <div className="seg auth-lang" role="group" aria-label="Language">
            <button type="button" aria-pressed={lang === "vi"} onClick={() => setLang("vi")}>VI</button>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}

function SignInInner() {
  const { tr } = useI18n();
  const { xmas } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });
      if (res.error) {
        haptic("warn");
        setErr(tr("Email hoặc mật khẩu chưa đúng.", "Invalid email or password."));
        return;
      }
      haptic("success");
      announceAccountChange();
      window.location.href = "/";
    } catch {
      haptic("warn");
      setErr(tr("Không thể kết nối tới máy chủ.", "Couldn't reach the server."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-hero">
        <Cat mood="happy" size={108} festive={xmas} />
        <h1>{tr("Chào mừng trở lại", "Welcome back")}</h1>
        <p className="small">{tr("Đăng nhập để mở lịch chăm da của bạn.", "Sign in to open your skincare routine.")}</p>
      </div>

      <form className="card stack-gap auth-form" onSubmit={onSubmit}>
        <label className="field">
          {tr("Email", "Email")}
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>
        <label className="field">
          {tr("Mật khẩu", "Password")}
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </label>
        {err && <p className="auth-err" role="alert">{err}</p>}
        <button className="pill wide" type="submit" disabled={busy}>
          {busy ? tr("Đang đăng nhập…", "Signing in…") : tr("Đăng nhập", "Sign in")}
        </button>
      </form>

      <p className="foot">
        {tr("Niks chỉ mở đăng ký bằng liên kết mời.", "Niks sign-up is by invitation only.")}
      </p>
    </AuthShell>
  );
}

type InviteCheckState =
  | { status: "loading" }
  | { status: "invalid"; reason: string }
  | { status: "valid"; emailLocked: boolean };

function SignUpInner() {
  const { tr } = useI18n();
  const { xmas } = useTheme();
  const [code, setCode] = useState<string | null>(null);
  const [check, setCheck] = useState<InviteCheckState>({ status: "loading" });
  const [proof, setProof] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (code !== null) return;
    const url = new URL(window.location.href);
    const nextCode = new URLSearchParams(url.hash.slice(1)).get("code") ?? url.searchParams.get("code") ?? "";
    setCode(nextCode.trim());
  }, [code]);

  useEffect(() => {
    if (code === null) return;
    window.history.replaceState(null, "", "/sign-up");
    if (!code) {
      setCheck({ status: "invalid", reason: "not_found" });
      return;
    }
    let active = true;
    fetch("/api/invites/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data?.valid) {
          setCheck({ status: "valid", emailLocked: Boolean(data.emailLocked) });
        } else {
          setCheck({ status: "invalid", reason: data?.reason ?? "not_found" });
        }
      })
      .catch(() => active && setCheck({ status: "invalid", reason: "not_found" }));
    return () => { active = false; };
  }, [code]);

  const reasonText = (r: string) => {
    if (r === "used") return tr("Liên kết mời này đã được sử dụng rồi.", "This invite link has already been used.");
    if (r === "expired") return tr("Liên kết mời này đã hết hạn. Nhờ người mời gửi mã mới nhé.", "This invite link has expired. Ask for a fresh one.");
    return tr("Bạn cần một liên kết mời hợp lệ để tạo tài khoản Niks.", "You need a valid invite link to create a Niks account.");
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (password.length < 8) {
      setErr(tr("Mật khẩu cần ít nhất 8 ký tự.", "Password must be at least 8 characters."));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/invites/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, proof: proof.trim(), name: name.trim(), email: email.trim().toLowerCase(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        haptic("warn");
        setErr(data?.error || tr("Không thể tạo tài khoản.", "Couldn't create account."));
        return;
      }
      haptic("success");
      if (data.signedIn) announceAccountChange();
      window.location.replace(data.signedIn ? "/" : "/sign-in");
    } catch {
      haptic("warn");
      setErr(tr("Không thể kết nối tới máy chủ.", "Couldn't reach the server."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      {check.status === "loading" && (
        <div className="auth-hero">
          <Cat mood="idle" size={96} festive={xmas} />
          <p className="small">{tr("Đang kiểm tra liên kết mời…", "Checking your invite…")}</p>
        </div>
      )}

      {check.status === "invalid" && (
        <div className="card stack-gap auth-hero">
          <Cat mood="sleepy" size={100} festive={xmas} />
          <h1>{tr("Chỉ dành cho người được mời", "Invite only")}</h1>
          <p className="small">{reasonText(check.reason)}</p>
          <a className="pill soft wide" href="/sign-in">{tr("Quay lại đăng nhập", "Back to sign in")}</a>
        </div>
      )}

      {check.status === "valid" && (
        <>
          <div className="auth-hero">
            <Cat mood="cheer" size={108} festive={xmas} />
            <h1>{tr("Chào mừng tới Niks!", "Welcome to Niks!")}</h1>
            <p className="small">{tr("Tạo tài khoản để bắt đầu routine với tủ đồ mẫu sẵn.", "Create your account to start with a sample shelf & routine.")}</p>
          </div>

          <form className="card stack-gap auth-form" onSubmit={onSubmit}>
            <label className="field">
              {tr("Tên của bạn", "Your name")}
              <input
                type="text"
                autoComplete="name"
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr("VD: Minh Anh", "e.g. Kaylie")}
              />
            </label>
            <label className="field">
              {tr("Email", "Email")}
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>
            {check.emailLocked && (
              <label className="field">
                {tr("Mã xác minh gửi qua email", "Verification code sent by email")}
                <input type="text" required minLength={22} maxLength={22} autoComplete="one-time-code"
                  value={proof} onChange={(e) => setProof(e.target.value)} />
              </label>
            )}
            <label className="field">
              {tr("Mật khẩu (tối thiểu 8 ký tự)", "Password (min 8 characters)")}
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </label>
            {err && <p className="auth-err" role="alert">{err}</p>}
            <button className="pill wide" type="submit" disabled={busy}>
              {busy ? tr("Đang tạo tài khoản…", "Creating account…") : tr("Tạo tài khoản", "Create account")}
            </button>
          </form>

          <p className="foot">
            <a href="/sign-in">{tr("Đã có tài khoản? Đăng nhập", "Already have an account? Sign in")}</a>
          </p>
        </>
      )}
    </AuthShell>
  );
}

/* ================= CÀI ĐẶT TÀI KHOẢN & MỜI BẠN ================= */

export function AccountSettingsCard({ user, toast }: { user: AppUser; toast: (m: string) => void }) {
  const { tr } = useI18n();
  const [changing, setChanging] = useState(false);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (newPw.length < 8) {
      setErr(tr("Mật khẩu mới cần ít nhất 8 ký tự.", "New password must be at least 8 characters."));
      return;
    }
    setBusy(true);
    try {
      const res = await authClient.changePassword({
        currentPassword: curPw,
        newPassword: newPw,
        revokeOtherSessions: true,
        fetchOptions: { headers: { "x-niks-account": user.id } },
      });
      if (res.error) {
        setErr(tr("Mật khẩu hiện tại chưa đúng.", "Current password is incorrect."));
        return;
      }
      setCurPw("");
      setNewPw("");
      setChanging(false);
      haptic("success");
      toast(tr("Đã đổi mật khẩu", "Password updated"));
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    try {
      try {
        for (const k of Object.keys(localStorage)) {
          if (k === "niks-advent-opened" || k.startsWith("niks-advent-opened:")) localStorage.removeItem(k);
        }
      } catch {}
      const result = await authClient.signOut({ fetchOptions: { headers: { "x-niks-account": user.id } } });
      if (result.error) throw new Error();
      announceAccountChange();
      document.documentElement.dataset.niksLocked = "true";
      window.location.replace("/sign-in");
    } catch {
      toast(tr("Đăng xuất chưa thành công. Hãy thử lại.", "Couldn't sign out. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card stack-gap">
      <div className="row-between">
        <div>
          <div className="h3">{tr("Tài khoản", "Account")}</div>
          <div className="small">{user.name} · {user.email}</div>
        </div>
        {user.role === "admin" && <span className="chip rose">Admin</span>}
      </div>

      {changing ? (
        <form className="stack-gap auth-form" onSubmit={onChangePassword}>
          <label className="field">
            {tr("Mật khẩu hiện tại", "Current password")}
            <input type="password" autoComplete="current-password" required value={curPw} onChange={(e) => setCurPw(e.target.value)} />
          </label>
          <label className="field">
            {tr("Mật khẩu mới (≥ 8 ký tự)", "New password (≥ 8 chars)")}
            <input type="password" autoComplete="new-password" required minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          </label>
          {err && <p className="auth-err">{err}</p>}
          <div className="row-btns">
            <button type="submit" className="pill sm" disabled={busy}>{tr("Lưu mật khẩu", "Save password")}</button>
            <button type="button" className="pill soft sm" onClick={() => { setChanging(false); setErr(null); }}>{tr("Huỷ", "Cancel")}</button>
          </div>
        </form>
      ) : (
        <div className="row-btns">
          <button type="button" className="pill soft sm" onClick={() => setChanging(true)}>{tr("Đổi mật khẩu", "Change password")}</button>
          <button type="button" className="pill danger sm" disabled={busy} onClick={signOut}>{tr("Đăng xuất", "Sign out")}</button>
        </div>
      )}
    </div>
  );
}

type InviteItem = {
  id: string;
  email: string | null;
  note: string;
  usedAt: string | null;
  revokedAt: string | null;
  expiresAt: string;
  usedBy: { id: string; name: string; email: string } | null;
};

export function InviteSettingsCard({ toast }: { toast: (m: string) => void }) {
  const api = useAccountApi();
  const { tr } = useI18n();
  const [invites, setInvites] = useState<InviteItem[]>([]);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [latestUrl, setLatestUrl] = useState<string | null>(null);

  const load = useCallback(() => {
    api("/api/invites", "GET").then(setInvites).catch(() => {});
  }, [api]);
  useEffect(() => { load(); }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await api("/api/invites", "POST", { email: email.trim() || undefined, note: note.trim() });
      setEmail("");
      setNote("");
      setLatestUrl(created.url);
      haptic("success");
      try {
        await navigator.clipboard.writeText(created.url);
        toast(tr("Đã tạo & sao chép liên kết mời!", "Invite created & copied!"));
      } catch {
        toast(tr("Đã tạo liên kết mời", "Invite created"));
      }
      load();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : tr("Không thể tạo liên kết mời", "Couldn't create invite"));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    try {
      await api(`/api/invites/${id}`, "DELETE");
      haptic();
      toast(tr("Đã thu hồi mã mời", "Invite revoked"));
      load();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : tr("Không thể thu hồi mã mời", "Couldn't revoke invite"));
    }
  };

  const now = Date.now();
  return (
    <div className="card stack-gap">
      <div className="h3">{tr("Mời bạn bè", "Invite friends")}</div>
      <p className="small">{tr("Tạo liên kết dùng một lần (hiệu lực 7 ngày). Có thể khoá theo email hoặc để trống.", "Create a one-time link (valid 7 days). For an email-bound invite, the recipient also receives a separate verification code.")}</p>
      <form className="stack-gap auth-form" onSubmit={create}>
        <label className="field">
          {tr("Email người nhận (không bắt buộc)", "Recipient email (optional)")}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="friend@example.com" />
        </label>
        <label className="field">
          {tr("Ghi chú (không bắt buộc)", "Note (optional)")}
          <input type="text" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("VD: Linh", "e.g. Linh")} />
        </label>
        <button className="pill sm" type="submit" disabled={busy}>
          {busy ? tr("Đang tạo…", "Creating…") : tr("Tạo liên kết mời", "Create invite link")}
        </button>
      </form>

      {latestUrl && (
        <div className="invite-box">
          <input type="text" readOnly value={latestUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Invite URL" />
        </div>
      )}

      {invites.length > 0 && (
        <ul className="invite-list">
          {invites.map((inv) => {
            const used = Boolean(inv.usedAt || inv.usedBy);
            const expired = !used && !inv.revokedAt && new Date(inv.expiresAt).getTime() <= now;
            return (
              <li key={inv.id} className="invite-row">
                <div className="grow">
                  <b>{inv.note || inv.email || tr("Lời mời tự do", "Open invite")}</b>
                  <div className="small">
                    {inv.revokedAt ? tr("Đã thu hồi", "Revoked") : used
                      ? tr(`Đã dùng bởi ${inv.usedBy?.name ?? "người dùng"}`, `Used by ${inv.usedBy?.name ?? "user"}`)
                      : expired
                        ? tr("Đã hết hạn", "Expired")
                        : inv.email
                          ? inv.email
                          : tr("Còn hiệu lực", "Active")}
                  </div>
                </div>
                {!used && !expired && !inv.revokedAt && (
                  <div className="row-btns tight">
                    <button type="button" className="pill danger sm" onClick={() => revoke(inv.id)}>{tr("Xoá", "Revoke")}</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
