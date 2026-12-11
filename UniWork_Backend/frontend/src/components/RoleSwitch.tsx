import { Building2, GraduationCap } from "lucide-react";

export type AccountRole = "student" | "company";

type RoleSwitchProps = {
  value: AccountRole;
  onChange: (role: AccountRole) => void;
};

export default function RoleSwitch({ value, onChange }: RoleSwitchProps) {
  return (
    <div className="segment segment-block" role="group" aria-label="Hisob turi">
      <button type="button" aria-pressed={value === "student"} onClick={() => onChange("student")}>
        <GraduationCap size={18} aria-hidden="true" /> Talaba
      </button>
      <button type="button" aria-pressed={value === "company"} onClick={() => onChange("company")}>
        <Building2 size={18} aria-hidden="true" /> Kompaniya
      </button>
    </div>
  );
}
