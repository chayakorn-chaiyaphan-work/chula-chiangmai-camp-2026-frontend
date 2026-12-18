import { groupMentors } from "../lib/groupMentors";
import type { MyGroup } from "../api/types";
import { Avatar, List, Row, SectionTitle } from "./ui";
import { PhoneLink } from "./PhoneLink";

export function MentorList({ group }: { group: MyGroup }) {
  const mentors = groupMentors(group);
  if (!mentors.length) return <p className="muted">ยังไม่มีพี่กลุ่ม</p>;
  return (
    <section aria-label="พี่กลุ่ม" style={{ flexShrink: 0 }}>
      <SectionTitle title="พี่กลุ่ม" />
      <List>
        {mentors.map((mentor, index) => {
          const name = mentor.nickname || mentor.name || `คนที่ ${index + 1}`;
          const year = mentor.academicYear;
          return (
            <Row
              key={mentor.userId ?? index}
              lead={<Avatar src={mentor.pictureUrl} name={name} />}
              title={name}
              sub={[year && (year === "บัณฑิต" ? year : `ปี ${year}`), mentor.faculty, mentor.phone].filter(Boolean).join(" · ")}
              trail={mentor.phone ? <PhoneLink phone={mentor.phone} variant="pill" ariaLabel={`โทรหาพี่กลุ่ม ${name}`} /> : undefined}
            />
          );
        })}
      </List>
    </section>
  );
}
