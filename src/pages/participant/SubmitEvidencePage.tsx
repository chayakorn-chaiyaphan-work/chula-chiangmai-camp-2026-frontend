import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, ImagePlus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import {
  Alert,
  Async,
  Badge,
  Button,
  Card,
  Note,
  TextArea,
} from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";
import { compressEvidence } from "../../lib/compressEvidence";
import { canSubmit } from "./SpecialPage";

const MAX_FILES = 4;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];

export function SubmitEvidencePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const readOnly = useReadOnly("evidence");
  const query = useQuery({
    queryKey: ["special", "detail", id],
    queryFn: ({ signal }) => endpoints.specialActivity(id, signal),
  });
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState("");
  const [fileError, setFileError] = useState("");
  const previews = useMemo(
    () => files.map((f) => URL.createObjectURL(f)),
    [files],
  );
  useEffect(
    () => () => previews.forEach((u) => URL.revokeObjectURL(u)),
    [previews],
  );

  const sending = useRef(false);
  const submit = useMutation({
    onError: () => {
      sending.current = false;
    },
    networkMode: "always",
    retry: false,
    mutationFn: async () => {
      const form = new FormData();
      if (text.trim()) form.set("text", text.trim());
      if (!navigator.onLine) throw new TypeError("offline");
      for (const file of files) form.append("images", await compressEvidence(file));
      return endpoints.submitEvidence(id, form);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["special"] });
      navigate("/special", { replace: true });
    },
  });

  const pick = (list: FileList | null) => {
    if (!list) return;
    const next = [...files, ...Array.from(list)];
    if (next.length > MAX_FILES) {
      setFileError(`เลือกได้สูงสุด ${MAX_FILES} รูป กรุณาเลือกใหม่`);
      return;
    }
    const bad = next.find((f) => !TYPES.includes(f.type) || f.size > MAX_BYTES);
    setFileError(
      bad ? "รองรับเฉพาะรูป JPG, PNG, WEBP หรือ HEIC ไม่เกิน 10 MB" : "",
    );
    setFiles(next.filter((f) => TYPES.includes(f.type) && f.size <= MAX_BYTES));
  };

  return (
    <Page title="ส่งหลักฐาน" back="/special">
      <Async query={query}>
        {(a) => {
          const needImage = a.evidenceTypes?.includes("IMAGE");
          const needText = a.evidenceTypes?.includes("TEXT");
          const ready =
            (!needImage || files.length > 0) &&
            (!needText || text.trim().length > 0 || needImage);
          const onSubmit = (e: FormEvent) => {
            e.preventDefault();
            if (ready && !readOnly && !sending.current) {
              sending.current = true;
              submit.mutate();
            }
          };
          if (!canSubmit(a)) {
            return (
              <Card pad>
                <strong>{a.title}</strong>
                <p className="muted">
                  {a.status !== "open"
                    ? "กิจกรรมนี้ปิดรับแล้ว"
                    : "กลุ่มของน้องส่งหลักฐานกิจกรรมนี้แล้ว"}
                </p>
              </Card>
            );
          }
          return (
            <form onSubmit={onSubmit} style={{ display: "grid", gap: 12 }}>
              <Card pad>
                <Badge tone="pink">
                  {a.points ? `+${a.points} คะแนนเข้ากลุ่ม` : "รอกำหนดคะแนน"}
                </Badge>
                <strong style={{ fontSize: 18 }}>{a.title}</strong>
                {a.details && <p>{a.details}</p>}
                <p className="muted" style={{ fontSize: 13 }}>
                  ส่งได้ถึง {formatWhen(a.closesAt)}
                </p>
              </Card>
              <Note tone="pink" icon={<CircleCheck size={16} />}>
                ส่งได้ครั้งเดียวต่อกลุ่ม ใครในกลุ่มก็ส่งแทนได้
                ตรวจรูปให้ดีก่อนส่งนะ
              </Note>
              {needImage && (
                <>
                  <label className="dropzone">
                    <ImagePlus
                      size={28}
                      className="accent-text"
                      aria-hidden="true"
                    />
                    <strong>แตะเพื่อถ่ายรูปหรือเลือกรูป</strong>
                    <span className="muted" style={{ fontSize: 12 }}>
                      JPG, PNG, WEBP หรือ HEIC ไม่เกิน 10 MB · สูงสุด {MAX_FILES} รูป
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={submit.isPending}
                      multiple
                      onChange={(e) => {
                        pick(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {fileError && <Alert>{fileError}</Alert>}
                  {previews.length > 0 && (
                    <div className="thumbs">
                      {previews.map((src, i) => (
                        <button
                          key={src}
                          type="button"
                          style={{ border: 0, padding: 0, background: "none" }}
                          onClick={() =>
                            setFiles(files.filter((_, j) => j !== i))
                          }
                          disabled={submit.isPending}
                          aria-label={`ลบรูปที่ ${i + 1}`}
                        >
                          <img src={src} alt={`รูปหลักฐาน ${i + 1}`} />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              {(needText || needImage) && (
                <TextArea
                  label={
                    needText && !needImage
                      ? "ข้อความ"
                      : "เล่าสั้น ๆ (ไม่บังคับ)"
                  }
                  value={text}
                  maxLength={2000}
                  disabled={submit.isPending}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="เช่น ถ่ายตอนพระอาทิตย์ตก ทุกคนอยู่ครบ"
                />
              )}
              {submit.isPending && needImage && <p role="status">กำลังเตรียมและส่งรูป…</p>}
              {submit.error && (
                <Alert>
                  {submit.error instanceof TypeError ||
                  submit.error instanceof DOMException
                    ? "เชื่อมต่อไม่ได้ กรุณาตรวจสถานะการส่งก่อนลองอีกครั้ง รูปและข้อความยังอยู่"
                    : errorMessage(submit.error)}
                </Alert>
              )}
              {needImage && !files.length && (
                <small>กรุณาแนบรูปอย่างน้อย 1 รูปก่อนส่ง</small>
              )}
              <Button
                type="submit"
                loading={submit.isPending}
                disabled={!ready || readOnly || submit.isSuccess}
              >
                ส่งหลักฐานของกลุ่ม
              </Button>
            </form>
          );
        }}
      </Async>
    </Page>
  );
}
