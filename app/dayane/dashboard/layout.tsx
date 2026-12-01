import NavbarAdmin from "@/components/navbar-admin";
import "@/styles/dashboard-theme.css"; // thème ivoire chaud du dashboard (supprimer cet import pour revenir à l'ancien design)

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="dash-shell min-h-screen flex flex-col">
      <NavbarAdmin />
      {children}
    </div>
  );
}
