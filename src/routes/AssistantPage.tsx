import AssistantChat from "../components/assistant/AssistantChat";
import { useAuth } from "../lib/auth-context";
import { attendanceRecords, classSessions, policies, subjects } from "../mock";

export default function AssistantPage() {
  const { user: currentUser } = useAuth();
  if (!currentUser) return null;

  return (
    <div className="flex flex-col gap-[var(--space-lg)]">
      <div>
        <h1 className="text-[length:var(--text-xl)] font-bold text-[var(--color-ink)]">
          Assistant
        </h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          Ask a plain-language question about your attendance. Every answer is computed from your
          real record — nothing is estimated or made up.
        </p>
      </div>

      <AssistantChat
        context={{
          student: currentUser,
          subjects,
          sessions: classSessions,
          records: attendanceRecords,
          policies,
        }}
      />
    </div>
  );
}
