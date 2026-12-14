import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Lock, Trophy } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError } from "../../api/client";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { AdminGroup } from "../../api/types";
import { Alert, Async, Badge, Button, Card, Chip, ChipSelect, Chips, ChipSep, EmptyState, Note, Pill, Row, Segmented, SelectInput, Sheet, TextArea, TextInput, Toggle } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";
import { hasInvalidScore, parseInteger, parseScore, scoreEntries } from "../../lib/score";


function ScoreTabs({ value }: { value: "give" | "history" }) {
  const navigate = useNavigate();
  return <Segmented label="คะแนน" value={value} onChange={(v) => navigate(v === "give" ? "/admin/scores/new" : "/admin/scores/history")} options={[{ value: "give", label: "ให้คะแนน" }, { value: "history", label: "ประวัติ" }]} />;
}

function useSettings() {
  return useQuery({ queryKey: ["admin", "settings"], queryFn: ({ signal }) => endpoints.admin.settings(signal) });
}

/** 4.7 + 4.8 — typed scores only (negative = deduct, empty = skip), then confirm. */
export function ScoreGivePage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const readOnly = useReadOnly();
  const groups = useQuery({ queryKey: ["admin", "groups"], queryFn: ({ signal }) => endpoints.admin.groups(signal) });
  const activities = useQuery({ queryKey: ["admin", "schedule"], queryFn: ({ signal }) => endpoints.admin.activities(undefined, signal) });
  const settings = useSettings();
  const [activityId, setActivityId] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const locked = settings.data?.scoresLocked;

  const entries = scoreEntries((groups.data ?? []).map((g) => ({ key: g, raw: values[g.group?.id ?? ""] ?? "" }))).map((e) => ({ group: e.key, points: e.points }));
  const invalid = hasInvalidScore(Object.values(values));
  const total = entries.reduce((s, e) => s + e.points, 0);
  const activityName = activities.data?.find((a) => a.id === activityId)?.name;

  const save = useMutation({
    mutationFn: () => endpoints.admin.scoreBatch({ activityId: activityId || null, reason: reason.trim() || undefined, entries: entries.map((e) => ({ groupId: e.group.group!.id!, points: e.points })) }),
    onSuccess: async () => {
      await Promise.all(["groups", "scores", "dashboard"].map((k) => queryClient.invalidateQueries({ queryKey: ["admin", k] })));
      await queryClient.invalidateQueries({ queryKey: ["scoreboard"] });
      navigate("/admin/scores/history", { replace: true });
    },
  });

  if (confirming) {
    return (
      <Page title="ยืนยันการให้คะแนน" back={false}>
        <Card pad>
          <span className="muted" style={{ fontSize: 12 }}>กิจกรรม</span>
          <strong style={{ font: "600 18px var(--font-heading)" }}>{activityName ?? "ไม่ระบุกิจกรรม"}</strong>
          <hr style={{ border: 0, borderTop: "1px solid var(--border-default)", width: "100%" }} />
          {entries.map((e) => (
            <div key={e.group.group?.id} style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{e.group.group?.name}</span>
              <strong className={e.points < 0 ? "danger-text" : undefined}>{e.points > 0 ? `+${e.points}` : e.points}</strong>
            </div>
          ))}
          <hr style={{ border: 0, borderTop: "1px solid var(--border-default)", width: "100%" }} />
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
            <span>รวม {entries.length} กลุ่ม</span><span>{total > 0 ? `+${total}` : total} คะแนน</span>
          </div>
          {reason.trim() && <span className="muted" style={{ fontSize: 13 }}>หมายเหตุ: {reason.trim()}</span>}
        </Card>
        <Note icon={<Clock size={16} />}>บันทึกชื่อผู้ให้และเวลาจากเซิร์ฟเวอร์ · แก้ได้ด้วยการยกเลิกรายการในประวัติ</Note>
        {save.error && <Alert>{errorMessage(save.error)}</Alert>}
        <Button loading={save.isPending} onClick={() => save.mutate()}>ยืนยันบันทึกคะแนน</Button>
        <Button variant="secondary" onClick={() => setConfirming(false)} disabled={save.isPending}>กลับไปแก้ไข</Button>
      </Page>
    );
  }

  return (
    <Page title="คะแนนกลุ่ม" back="/admin/manage">
      <ScoreTabs value="give" />
      {locked && <Note tone="danger" icon={<Lock size={16} />}>ล็อกคะแนนแล้ว ปลดล็อกได้ที่แท็บประวัติ</Note>}
      <SelectInput
        label="กิจกรรม"
        value={activityId}
        onChange={(e) => setActivityId(e.target.value)}
        options={[{ value: "", label: "ไม่ระบุกิจกรรม" }, ...(activities.data ?? []).map((a) => ({ value: a.id ?? "", label: `${a.name}${a.campDay ? ` · วันที่ ${a.campDay}` : ""}` }))]}
      />
      <Async query={groups}>
        {(list) => (
          <div className="card list">
            {[...list].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).map((g: AdminGroup) => {
              const id = g.group?.id ?? "";
              const raw = values[id] ?? "";
              const bad = !parseScore(raw).ok;
              return (
                <Row
                  key={id}
                  title={g.group?.name}
                  sub={bad ? <span className="danger-text">ใส่ได้เฉพาะจำนวนเต็ม</span> : `รวม ${g.totalScore ?? 0} คะแนน`}
                  trail={
                    <label className="score-input">
                      <input
                        inputMode="numeric"
                        aria-label={`คะแนนของ${g.group?.name}`}
                        value={raw}
                        disabled={locked || readOnly}
                        placeholder="—"
                        onChange={(e) => setValues({ ...values, [id]: e.target.value.replace(/[^\d-]/g, "") })}
                      />
                      <span>คะแนน</span>
                    </label>
                  }
                />
              );
            })}
          </div>
        )}
      </Async>
      <TextArea label="เหตุผล / หมายเหตุ (ไม่บังคับ)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น ทำฐานครบ, หักเพราะมาสาย" />
      <Note>พิมพ์คะแนนในช่องของแต่ละกลุ่ม · ใส่เครื่องหมายลบ (-) เพื่อหักคะแนน · เว้นว่าง = ไม่ให้คะแนน</Note>
      <Button disabled={!entries.length || invalid || locked || readOnly} onClick={() => setConfirming(true)}>ตรวจสอบก่อนบันทึก ({entries.length} กลุ่ม)</Button>
    </Page>
  );
}

/** 4.9 */
export function ScoreHistoryPage() {
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const [groupId, setGroupId] = useState("");
  const [kind, setKind] = useState<"" | "add" | "deduct" | "reversed">("");
  const groups = useQuery({ queryKey: ["admin", "groups"], queryFn: ({ signal }) => endpoints.admin.groups(signal) });
  const settings = useSettings();
  const scores = useQuery({ queryKey: ["admin", "scores", groupId, kind], queryFn: ({ signal }) => endpoints.admin.scores({ groupId: groupId || undefined, kind: kind || undefined }, signal) });
  const [reversing, setReversing] = useState<string | null>(null);
  const updateSettings = useMutation({
    mutationFn: (patch: { scoreboardVisible?: boolean; scoresLocked?: boolean }) => endpoints.admin.updateSettings(patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "settings"] }),
  });
  const reverse = useMutation({
    mutationFn: (id: string) => endpoints.admin.reverseScore(id),
    onSuccess: async () => {
      setReversing(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "scores"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "groups"] });
    },
  });
  const s = settings.data;

  return (
    <Page title="คะแนนกลุ่ม" back="/admin/manage">
      <ScoreTabs value="history" />
      <div className="card list">
        <Row title="แสดงอันดับให้น้องเห็น" sub="ปิดช่วงท้ายค่ายเพื่อลุ้นตอนประกาศผล" trail={<Toggle label="แสดงอันดับให้น้องเห็น" checked={Boolean(s?.scoreboardVisible)} disabled={!s || readOnly || updateSettings.isPending} onChange={(v) => updateSettings.mutate({ scoreboardVisible: v })} />} />
        <Row title="ล็อกคะแนน" sub="เมื่อล็อกแล้วเพิ่ม/หัก/ยกเลิกไม่ได้" trail={<Toggle label="ล็อกคะแนน" checked={Boolean(s?.scoresLocked)} disabled={!s || readOnly || updateSettings.isPending} onChange={(v) => updateSettings.mutate({ scoresLocked: v })} />} />
      </div>
      {updateSettings.error && <Alert>{errorMessage(updateSettings.error)}</Alert>}
      <Link className="card list" to="/admin/scores/adjust"><Row lead={<Trophy size={18} className="accent-text" />} title="ปรับคะแนนรวมของกลุ่มโดยตรง" chevron /></Link>
      <Chips>
        <ChipSelect label="กลุ่ม" value={groupId} onChange={setGroupId} options={[{ value: "", label: "ทั้งหมด" }, ...(groups.data ?? []).map((g) => ({ value: g.group?.id ?? "", label: g.group?.name ?? "" }))]} />
        <ChipSep />
        {([["", "ทั้งหมด"], ["add", "เพิ่ม"], ["deduct", "หัก"], ["reversed", "ยกเลิกแล้ว"]] as const).map(([k, label]) => <Chip key={k} on={kind === k} onClick={() => setKind(k)}>{label}</Chip>)}
      </Chips>
      {reverse.error && <Alert>{errorMessage(reverse.error)}</Alert>}
      <Async query={scores}>
        {(list) => list.length ? (
          <div className="card list">
            {list.map((e) => {
              const cancelled = Boolean(e.reversedBy);
              const label = e.source === "adjustment" ? "ปรับคะแนน" : e.source === "submission" ? `กิจกรรมพิเศษ: ${e.activityName ?? ""}` : e.source === "reversal" ? "ยกเลิกรายการ" : e.activityName || "ไม่ระบุกิจกรรม";
              return (
                <Row
                  key={e.id}
                  muted={cancelled}
                  title={<><strong className={(e.points ?? 0) < 0 ? "danger-text" : undefined}>{(e.points ?? 0) > 0 ? `+${e.points}` : e.points}</strong> {e.group?.name}</>}
                  sub={`${label}${e.reason ? ` · ${e.reason}` : ""} · ${e.createdByName ?? ""} · ${formatWhen(e.createdAt)}${cancelled ? " · ยกเลิกแล้ว" : ""}`}
                  trail={!cancelled && e.source !== "reversal" && !s?.scoresLocked && !readOnly ? <Pill danger onClick={() => setReversing(e.id ?? null)}>ยกเลิก</Pill> : undefined}
                />
              );
            })}
          </div>
        ) : <EmptyState title="ยังไม่มีรายการคะแนน" />}
      </Async>
      <Sheet open={Boolean(reversing)} onClose={() => setReversing(null)} title="ยกเลิกรายการคะแนน?">
        <p>ระบบจะสร้างรายการกลับเพื่อหักคะแนนนี้ออก รายการเดิมยังอยู่ในประวัติ</p>
        <Button variant="danger" loading={reverse.isPending} onClick={() => reversing && reverse.mutate(reversing)}>ยืนยันยกเลิกรายการ</Button>
      </Sheet>
    </Page>
  );
}

/** 4.31 — direct total adjustment for mistakes, no activity. */
export function ScoreAdjustPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const readOnly = useReadOnly();
  const groups = useQuery({ queryKey: ["admin", "groups"], queryFn: ({ signal }) => endpoints.admin.groups(signal) });
  const settings = useSettings();
  const [groupId, setGroupId] = useState(params.get("groupId") ?? "");
  const [mode, setMode] = useState<"total" | "delta">("total");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const group = groups.data?.find((g) => g.group?.id === groupId);
  const current = group?.totalScore ?? 0;
  const parsed = parseInteger(value);
  const delta = parsed === null ? null : mode === "total" ? parsed - current : parsed;
  const locked = settings.data?.scoresLocked;

  const save = useMutation({
    mutationFn: () => endpoints.admin.adjustScore(groupId, { reason: reason.trim(), expectedTotal: current, ...(mode === "total" ? { newTotal: parsed! } : { delta: parsed! }) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.invalidateQueries({ queryKey: ["scoreboard"] });
      navigate("/admin/scores/history", { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "TOTAL_CHANGED") void queryClient.invalidateQueries({ queryKey: ["admin", "groups"] });
    },
  });

  return (
    <Page title="ปรับคะแนนกลุ่ม" back="/admin/scores/history">
      <Note icon={<Trophy size={16} />}>ใช้แก้คะแนนที่ให้ผิด โดยไม่ต้องผูกกับกิจกรรม · ระบบจะบันทึกเป็นรายการ “ปรับคะแนน” ในประวัติ</Note>
      {locked && <Note tone="danger" icon={<Lock size={16} />}>ล็อกคะแนนแล้ว ปรับคะแนนไม่ได้</Note>}
      <SelectInput label="กลุ่ม" value={groupId} onChange={(e) => { setGroupId(e.target.value); save.reset(); }} options={[{ value: "", label: "เลือกกลุ่ม" }, ...(groups.data ?? []).map((g) => ({ value: g.group?.id ?? "", label: g.group?.name ?? "" }))]} />
      {group && (
        <>
          <div className="split">
            <div className="stat stat--subtle"><span>คะแนนรวมตอนนี้</span><strong className="big-number">{current}</strong></div>
            <TextInput
              label={mode === "total" ? "คะแนนรวมใหม่ (พิมพ์)" : "จำนวนที่เพิ่ม/ลด (พิมพ์)"}
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d-]/g, ""))}
              placeholder={mode === "total" ? String(current) : "-10"}
            />
          </div>
          {delta !== null && delta !== 0 && (
            <div className="note note--pink" style={{ justifyContent: "space-between", fontSize: 13 }}>
              <span>จะบันทึกรายการปรับคะแนน</span>
              <strong className={delta < 0 ? "danger-text" : undefined}>{delta > 0 ? `+${delta}` : delta} คะแนน</strong>
            </div>
          )}
          <Chips><Pill onClick={() => { setMode(mode === "total" ? "delta" : "total"); setValue(""); }}>{mode === "total" ? "สลับเป็นพิมพ์จำนวน +/-" : "สลับเป็นพิมพ์คะแนนรวมใหม่"}</Pill></Chips>
          <TextArea label="เหตุผล (ต้องกรอก)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น ให้คะแนนฐานภูมิปัญญาเกินไป 10 คะแนน" />
        </>
      )}
      <Note icon={<Clock size={16} />}>ถ้าผิดเพราะรายการเดียว แนะนำกด “ยกเลิก” รายการนั้นในประวัติแทน</Note>
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      <Button loading={save.isPending} disabled={!group || delta === null || delta === 0 || !reason.trim() || locked || readOnly} onClick={() => save.mutate()}>บันทึกการปรับคะแนน</Button>
      {group && <Badge tone="muted">อันดับปัจจุบัน #{group.rank}</Badge>}
    </Page>
  );
}
