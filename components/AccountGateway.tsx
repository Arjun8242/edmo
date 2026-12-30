"use client";
import type { Role } from "@prisma/client";
import { ArrowRight, GraduationCap, LockKeyhole, LogOut } from "lucide-react";
import { useState } from "react";
import Planner, { type InitialPlannerData } from "./Planner";

const demoAccounts = [
  {
    id: "marketing",
    initials: "MC",
    name: "Maya Chen",
    roleLabel: "Marketing",
    email: "marketing@example.edu",
  },
  {
    id: "advisor",
    initials: "AR",
    name: "Alex Reed",
    roleLabel: "Advisor",
    email: "advisor@example.edu",
  },
] as const;

export default function AccountGateway({
  user,
  initialData,
}: {
  user: { name: string; role: Role } | null;
  initialData?: InitialPlannerData;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function switchAccount(demoAccount?: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        "/api/auth/" + (demoAccount ? "login" : "logout"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(demoAccount ? { demoAccount } : {}),
        },
      );
      if (!response.ok) {
        throw Error();
      }
      history.replaceState(null, "", "/");
      location.reload();
    } catch {
      setError("Unable to change accounts. Please retry.");
      setBusy(false);
    }
  }

  return (
    <>
      <header>
        <div className="bar">
          <strong className="brand">
            <GraduationCap /> EDMO <span>360</span>
          </strong>
          <span className="school">Connected University</span>
          {user && (
            <button
              type="button"
              className="quiet"
              title="Sign out"
              disabled={busy}
              onClick={() => void switchAccount()}
            >
              {user.name}
              <LogOut size={16} />
            </button>
          )}
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {!user ? (
        <main className="entry">
          <section className="hero">
            <small>Connected University</small>
            <h1>Campaign planner</h1>
            <p>
              Plan your channel mix, review creative and simulate an event
              launch.
            </p>
          </section>
          <section>
            <h2>Choose a demo account</h2>
            {demoAccounts.map((account) => (
              <button
                type="button"
                disabled={busy}
                className="account"
                key={account.id}
                onClick={() => void switchAccount(account.id)}
              >
                <b>{account.initials}</b>
                <span>
                  {account.name} · {account.roleLabel}
                  <em>{account.email}</em>
                </span>
                <ArrowRight />
              </button>
            ))}
          </section>
        </main>
      ) : user.role === "ADVISOR" ? (
        <main className="entry">
          <section>
            <LockKeyhole />
            <h1>Access denied</h1>
            <p>
              Only Marketing can open the planner. Sign out to switch accounts.
            </p>
          </section>
        </main>
      ) : (
        <Planner initialData={initialData} />
      )}
    </>
  );
}
