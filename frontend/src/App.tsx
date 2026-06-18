import { Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { HomePage } from "@/pages/HomePage";
import { CreateBountyPage } from "@/pages/CreateBountyPage";
import { BountyDetailPage } from "@/pages/BountyDetailPage";
import { DashboardPage } from "@/pages/DashboardPage";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreateBountyPage />} />
        <Route path="/bounties/:bountyId" element={<BountyDetailPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
      </Routes>
    </AppShell>
  );
}
