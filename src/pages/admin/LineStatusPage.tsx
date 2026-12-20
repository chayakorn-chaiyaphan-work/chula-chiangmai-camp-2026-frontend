import { useQuery } from "@tanstack/react-query";
import { endpoints } from "../../api/endpoints";
import { Page } from "../../layouts/Shell";
import { Button, List, Row, Note } from "../../components/ui";

export function LineStatusPage() {
  const { data, isFetching, refetch, error } = useQuery({
    queryKey: ["admin", "line-status"],
    queryFn: ({ signal }) => endpoints.admin.lineStatus(signal),
    retry: false,
  });
  return (
    <Page title="สถานะ LINE OA" back="/admin/manage">
      {error || !data?.connected ? (
        <Note>
          {isFetching ? "กำลังตรวจสอบ…" : "ตรวจสอบการเชื่อมต่อไม่ได้"}
        </Note>
      ) : (
        <List>
          <Row
            title={data.displayName}
            sub={data.basicId + " · เชื่อมต่อแล้ว"}
          />
          <Row title="ใช้ไปเดือนนี้" trail={String(data.totalUsage)} />
          <Row title="โควตารายเดือน" trail={String(data.value ?? "ไม่จำกัด")} />
          {data.value != null && (
            <Row
              title="คงเหลือ"
              trail={String(Math.max(0, data.value - data.totalUsage))}
            />
          )}
          <Row
            title="ตรวจล่าสุด"
            sub={new Date(data.checkedAt).toLocaleString("th-TH")}
          />
        </List>
      )}
      <Note>ระบบส่ง LINE เฉพาะเมื่อระบบล่มถึงผู้ดูแลเท่านั้น</Note>
      <Button loading={isFetching} onClick={() => void refetch()}>
        ตรวจสอบอีกครั้ง
      </Button>
    </Page>
  );
}
