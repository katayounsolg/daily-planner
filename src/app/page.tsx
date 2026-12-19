// The Dashboard is the home page ("/"). It shows a summary of your day.
// The weather widget sits beside the page title.
import { Dashboard } from "@/components/dashboard/dashboard";

export default function DashboardPage() {
  return (
    <div>
      <div className="mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-muted-foreground">
            Your day at a glance — tasks, focus time, and progress.
          </p>
        </div>
      </div>

      <Dashboard />
    </div>
  );
}
