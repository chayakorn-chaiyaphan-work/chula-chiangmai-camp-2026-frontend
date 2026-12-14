import { useQuery } from "@tanstack/react-query";
import { Lock, Phone } from "lucide-react";
import { useParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { DEPARTMENT_LABEL, DIET_LABEL, PRESENCE_LABEL } from "../../api/types";
import type { PersonalInfo } from "../../api/types";
import { Async, Avatar, KeyValues, Note, SectionTitle } from "../../components/ui";
import { Page } from "../../layouts/Shell";

function tel(phone?: string) {
  if (!phone) return "-";
  return <a className="accent-text" href={`tel:${phone.replace(/[^\d+]/g, "")}`} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}><Phone size={14} aria-hidden="true" />{phone}</a>;
}

function HealthAndContact({ info }: { info: PersonalInfo }) {
  return (
    <>
      <SectionTitle title="สุขภาพและอาหาร" />
      <KeyValues items={[["ศาสนา", info.religion], ["อาหาร", DIET_LABEL[info.dietType ?? ""] ?? info.dietType], ["แพ้อาหาร", info.foodAllergies || "-"], ["โรคประจำตัว", info.medicalConditions || "-"], ["แพ้ยา", info.drugAllergies || "-"]]} />
      <SectionTitle title="ข้อมูลติดต่อ" />
      <KeyValues items={[["เบอร์ติดต่อ", tel(info.phone)], ["ผู้ติดต่อฉุกเฉิน", info.emergencyContactName], ["เบอร์ฉุกเฉิน", tel(info.emergencyContactPhone)]]} />
    </>
  );
}

/** 2.4 — participant detail, read-only. Opening it is logged by the backend. */
export function ParticipantDetailPage() {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["directory", "participant", id], queryFn: ({ signal }) => endpoints.participantDetail(id, signal) });
  return (
    <Page title="ข้อมูลน้อง" back>
      <Note icon={<Lock size={16} />}>ดูได้อย่างเดียว แก้ไขข้อมูลได้ที่ทีมจัดค่าย</Note>
      <Async query={query}>
        {(p) => (
          <>
            <div className="hello">
              <Avatar name={p.nickname || p.firstName} size="large" tone="pink" />
              <div>
                <h2>น้อง{p.nickname}</h2>
                <p className="muted" style={{ fontSize: 13 }}>{p.firstName} {p.lastName} · {p.school} {p.grade} · {p.group?.name}</p>
              </div>
            </div>
            {p.presence?.status && <Note>สถานะ: {PRESENCE_LABEL[p.presence.status]}{p.presence.note ? ` · ${p.presence.note}` : ""}</Note>}
            <HealthAndContact info={p} />
          </>
        )}
      </Async>
    </Page>
  );
}

/** 2.10 — staff detail, read-only. */
export function StaffDetailPage() {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["directory", "staff", id], queryFn: ({ signal }) => endpoints.staffDetail(id, signal) });
  return (
    <Page title="ข้อมูล Staff" back>
      <Note icon={<Lock size={16} />}>ดูได้อย่างเดียว แก้ไขข้อมูลได้ที่ทีมจัดค่าย</Note>
      <Async query={query}>
        {(s) => (
          <>
            <div className="hello">
              <Avatar name={s.nickname || s.firstName} size="large" />
              <div>
                <h2>พี่{s.nickname}</h2>
                <p className="muted" style={{ fontSize: 13 }}>{s.firstName} {s.lastName} · {(s.departments ?? []).map((d) => DEPARTMENT_LABEL[d]).join(", ")}</p>
              </div>
            </div>
            <KeyValues items={[["ฝ่าย", (s.departments ?? []).map((d) => DEPARTMENT_LABEL[d]).join(", ")], ["กลุ่มที่ดูแล", s.group?.name], ["คณะ / ชั้นปี", [s.faculty, s.academicYear && `ปี ${s.academicYear}`].filter(Boolean).join(" ")]]} />
            <HealthAndContact info={s} />
          </>
        )}
      </Async>
    </Page>
  );
}
