import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, CircleCheck, Undo2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { Checkin, SubjectType } from "../../api/types";
import { Alert, Async, Avatar, Button, Card, IconTile, List, Pill, Row, SectionTitle, Segmented, Sheet } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatTime } from "../../lib/time";
import { isCompleteCode, normalizeCode } from "../../lib/code";

import { initLiff } from "../../lib/liff";

/** 4.4 / 4.4b — check in campers (N) or staff (P) by code or QR scan. */
export function CheckinPage() {
  const [params, setParams] = useSearchParams();
  const type: SubjectType = params.get("type") === "staff" ? "staff" : "participant";
  const prefix = type === "staff" ? ("P" as const) : ("N" as const);
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const [code, setCode] = useState("");
  const [recent, setRecent] = useState<Checkin[]>([]);
  const [showMissing, setShowMissing] = useState(false);
  const [scanError, setScanError] = useState("");

  const [day, setDay] = useState("1");
  const [label, setLabel] = useState("");
  const [closing, setClosing] = useState<string>();
  const resetRound = () => {
    setClosing(undefined);
    setRecent([]);
    setShowMissing(false);
    setCode("");
    setLabel("");
    checkin.reset();
    void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
  };
  const closeRound = useMutation({
    mutationFn: endpoints.admin.closeRound,
    onSuccess: () => {
      queryClient.setQueryData(["admin", "round"], {});
      resetRound();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin", "round"] }),
  });
  const openRound = useMutation({
    mutationFn: () => endpoints.admin.openRound(Number(day), label.trim()),
    onSuccess: (value) => {
      queryClient.setQueryData(["admin", "round"], value);
      resetRound();
    },
    onError: () => queryClient.invalidateQueries({ queryKey: ["admin", "round"] }),
  });
  const round = useQuery({ queryKey: ["admin", "round"], queryFn: ({ signal }) => endpoints.admin.currentRound(signal), refetchInterval: 30_000 });
  const missing = useQuery({
    queryKey: ["admin", "missing", round.data?.id, type],
    queryFn: ({ signal }) => endpoints.admin.missing(round.data!.id!, type, signal),
    enabled: showMissing && Boolean(round.data?.id),
  });
  const canLookup = Boolean(round.data?.id) && !readOnly && isCompleteCode(code, prefix);
  const lookup = useQuery({
    queryKey: ["admin", "checkin-preview", code, round.data?.id],
    enabled: canLookup,
    queryFn: () => endpoints.admin.previewCheckin(code),
    staleTime: 0, retry: false,
  });
  const person = canLookup && !lookup.isFetching && !lookup.error ? lookup.data : undefined;
  const checkin = useMutation({
    mutationFn: (value: string) => endpoints.admin.checkin({ expectedPersonId: person?.id, code: value, roundId: round.data?.id }),
    onError: () => queryClient.invalidateQueries({queryKey:["admin","round"]}),
    onSuccess: async (c) => {
      setRecent((list) => [c, ...list].slice(0, 20));
      setCode("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "round"] });
      await queryClient.invalidateQueries({ queryKey: ["presence"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    },
  });
  const cancel = useMutation({
    mutationFn: (id: string) => endpoints.admin.cancelCheckin(id),
    onSuccess: async (_d, id) => {
      setRecent((list) => list.filter((c) => c.id !== id));
      await queryClient.invalidateQueries({ queryKey: ["admin", "round"] });
    },
  });

  const valid = Boolean(person?.id) && person?.type === type && !checkin.isPending;
  const submit = (e: FormEvent) => { e.preventDefault(); if (valid) checkin.mutate(code); };

  const scan = async () => {
    setScanError("");
    try {
      const liff = await initLiff();
      if (!liff.isApiAvailable?.("scanCodeV2")) throw new Error("สแกนได้เฉพาะในแอป LINE");
      const result = await liff.scanCodeV2();
      if (result.value) {
        const next = normalizeCode(result.value, prefix);
        setCode(next);
        checkin.reset();
      }
    } catch {
      setScanError("สแกนไม่ได้ กรุณาเปิดผ่าน LINE และอนุญาตกล้อง หรือพิมพ์รหัสแทน");
    }
  };

  const counts = type === "staff" ? round.data?.staff : round.data?.participants;
  const percent = counts?.total ? Math.round(((counts.checkedIn ?? 0) / counts.total) * 100) : 0;
  const mine = recent.filter((c) => c.roundId === round.data?.id && c.subject?.type === type);

  return (
    <Page title="เช็คชื่อ" back="/admin/manage">
      <Segmented label="ประเภท" value={type} onChange={(v) => { setParams(v === "staff" ? { type: v } : {}, { replace: true }); setCode(""); checkin.reset(); }} options={[{ value: "participant", label: "ลูกค่าย" }, { value: "staff", label: "Staff" }]} />
      <Async query={round} skeletons={1}>
        {(r) => !r.id ? (
          <Card pad>
            <strong>ยังไม่มีรอบเช็กชื่อที่เปิดอยู่</strong>
            {!readOnly && <form style={{ display: "grid", gap: 10 }} onSubmit={e => { e.preventDefault(); if (label.trim() && !openRound.isPending) openRound.mutate(); }}>
              <label>วันที่ของค่าย<input className="input" type="number" min="1" required value={day} onChange={e => setDay(e.target.value)} /></label>
              <label>ชื่อรอบ<input className="input" placeholder="เช่น รอบเช้า" required value={label} onChange={e => setLabel(e.target.value)} /></label>
              <Button type="submit" disabled={!label.trim()} loading={openRound.isPending}>เปิดรอบเช็กชื่อ</Button>
              {openRound.error && <Alert>{errorMessage(openRound.error)}</Alert>}
            </form>}
          </Card>
        ) : (
          <Card pad tone="dark">
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--text-on-dark-muted)" }}>
              <span>เช็คชื่อ{type === "staff" ? " staff" : ""} วันที่ {r.campDay} · {r.label}</span>
              <button type="button" onClick={() => setShowMissing(true)} style={{ border: 0, background: "none", color: "var(--pink-300)", fontWeight: 600 }}>
                ยังไม่มา {(counts?.total ?? 0) - (counts?.checkedIn ?? 0)} ›
              </button>
            </div>
            <strong className="big-number">{counts?.checkedIn ?? 0} / {counts?.total ?? 0} คน</strong>
            <div className="progress" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div>
            {!readOnly && <Button variant="secondary" disabled={checkin.isPending} onClick={() => { closeRound.reset(); setClosing(r.id); }}>จบรอบเช็กชื่อ</Button>}
          </Card>
        )}
      </Async>
      <Sheet open={!!closing} title="จบรอบเช็กชื่อ?" onClose={() => setClosing(undefined)}>
        <p>ประวัติการเช็กชื่อจะยังอยู่ เมื่อจบรอบแล้วจะรับเช็กชื่อในรอบนี้เพิ่มไม่ได้</p>
        {closeRound.error && <Alert>{errorMessage(closeRound.error)}</Alert>}
        <Button variant="danger" loading={closeRound.isPending} disabled={readOnly || !closing || closing !== round.data?.id} onClick={() => closing && closeRound.mutate(closing)}>ยืนยันจบรอบ</Button>
      </Sheet>
      {round.data?.id && <form onSubmit={submit} style={{ display: "grid", gap: 8 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            className="input input--code"
            aria-label={type === "staff" ? "รหัส staff" : "รหัสน้อง"}
            placeholder={`${prefix}001`}
            value={code}
            onChange={(e) => { setCode(normalizeCode(e.target.value, prefix)); checkin.reset(); }}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="icon-tile" style={{ width: 52, height: 52, border: 0 }} disabled={!round.data?.id || readOnly} onClick={scan} aria-label="สแกน QR"><Camera size={22} /></button>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>พิมพ์รหัส{type === "staff" ? " staff" : "น้อง"} หรือกดปุ่มกล้องเพื่อสแกน QR จากหน้า “ฉัน” ของ{type === "staff" ? "พี่" : "น้อง"}</span>
        {code.length >= 4 && !isCompleteCode(code, prefix) && <Alert>ไม่พบรหัสนี้ กรุณากรอกรหัส {prefix} ตามด้วยเลข 001–999</Alert>}
        {canLookup && lookup.isFetching && <span>กำลังตรวจสอบรหัส…</span>}
        {canLookup && lookup.error && <Alert>{errorMessage(lookup.error)}</Alert>}
        {person && <Card pad><strong>{person.nickname} · {person.name}</strong><div>{person.groupName ?? person.department}</div></Card>}
        {scanError && <Alert>{scanError}</Alert>}
        {checkin.error && <Alert>{errorMessage(checkin.error)}</Alert>}
        {checkin.data && checkin.data.roundId === round.data?.id && !checkin.isPending && !checkin.error && (
          <Alert ok>เช็คชื่อ {checkin.data.subject?.nickname || checkin.data.subject?.name} แล้ว · {formatTime(checkin.data.createdAt)}</Alert>
        )}
        <Button type="submit" icon={<CircleCheck size={18} />} loading={checkin.isPending} disabled={!valid || readOnly}>ยืนยันเช็คชื่อเข้า</Button>
      </form>}
      {mine.length > 0 && (
        <>
          <SectionTitle title="เช็คชื่อล่าสุด (เครื่องนี้)" />
          <List>
            {mine.map((c) => (
              <Row
                key={c.id}
                lead={<IconTile><CircleCheck size={18} /></IconTile>}
                title={`${type === "staff" ? "พี่" : "น้อง"}${c.subject?.nickname || c.subject?.name}`}
                sub={[c.subject?.groupName, c.subject?.department].filter(Boolean).join(" · ")}
                trail={<><span className="muted" style={{ fontSize: 12 }}>{formatTime(c.createdAt)}</span><Pill danger onClick={() => c.id && cancel.mutate(c.id)} aria-label="ยกเลิกการเช็คชื่อ"><Undo2 size={14} /> ยกเลิก</Pill></>}
              />
            ))}
          </List>
        </>
      )}
      <Sheet open={showMissing} onClose={() => setShowMissing(false)} title={`ยังไม่เช็คชื่อ (${type === "staff" ? "staff" : "น้อง"})`}>
        {missing.isPending ? <p className="muted">กำลังโหลด…</p> : missing.error ? <Alert>{errorMessage(missing.error)}</Alert> : (
          <List>
            {(missing.data ?? []).map((p) => <Row key={p.id} lead={<Avatar src={p.pictureUrl} name={p.nickname || p.name} size="small" />} title={p.nickname || p.name} sub={p.groupName || p.department} />)}
            {!(missing.data ?? []).length && <Row title="ทุกคนเช็คชื่อแล้ว" />}
          </List>
        )}
      </Sheet>
    </Page>
  );
}
