/** Reading the volunteer form: numbers, names, roles, and who is the same person. Everyone is made up. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanEmail, cleanFormNumber, cleanStudentId, dropShared, groupPeople, namesTouch, readAnswers, roleText, sameName, studentIdOfEmail } from "../src/lib/volunteer-form";
import { answer } from "./people";

test("member numbers as Excel leaves them, and everything that is not one", () => {
  for (const [typed, want] of [["990234567.0", "990234567"], ["9.90234567E8", "990234567"], [" 0990234567 ", "990234567"], ["#990 234 567", "990234567"], ["N/A", null], ["I/A", null], ["n.a", null], ["-", null], ["", null], ["0", null], ["1234", null], ["not yet", null], ["12345678901234", null]] as const) {
    assert.equal(cleanFormNumber(typed), want, typed);
  }
});

test("registration numbers and SLIIT addresses", () => {
  for (const [typed, want] of [["it99000200", "IT99000200"], ["IT 99 0002 00", "IT99000200"], ["IT99000200@my.sliit.lk", "IT99000200"], ["99000200", null], ["N/A", null], ["", null]] as const) assert.equal(cleanStudentId(typed), want, typed);
  assert.equal(studentIdOfEmail("IT99000200@my.sliit.lk"), "IT99000200");
  // Only SLIIT hands out these addresses. Anyone can make the others.
  for (const e of ["it99000200@gmail.com", "it99000200@my.sliit.lk.example.com", "it99000200@sliit.lk", "x@it99000200@my.sliit.lk", "it99000200+x@my.sliit.lk.co"]) assert.equal(studentIdOfEmail(e), null, e);
  assert.equal(cleanEmail(" Someone@Example.LK "), "someone@example.lk");
  assert.equal(cleanEmail("someone at example"), null);
});

test("roles in plain words, never one that means something to the app", () => {
  const one = (team: string, role: string) => roleText([{ team, role }]);
  assert.equal(one("Finance", "Lead"), "Finance team lead");
  assert.equal(one("Finance", "Co Lead"), "Finance team co-lead");
  assert.equal(one("Finance", "Co-Lead"), "Finance team co-lead");
  assert.equal(one("Finance", "Member"), "Finance team member");
  assert.equal(one("Finance Team", "Team Lead"), "Finance team lead");
  assert.equal(one("Program/Coordination", "Member"), "Program and coordination team member");
  assert.equal(one("PR", "Member"), "PR team member");
  assert.equal(one("Journalist", "Member"), "Journalist");
  assert.equal(one("Finance", "Chairpersion"), "Chairperson");
  assert.equal(one("", "Chairperson"), "Chairperson");
  assert.equal(one("N/A", "Vice Chairperson"), "Vice Chair");
  assert.equal(one("", "Vice Chair"), "Vice Chair");
  // On the real form the title stands in the team's column.
  assert.equal(one("Chairperson", "Lead"), "Chairperson");
  assert.equal(one("Chairpersion", "Co Lead"), "Chairperson");
  assert.equal(one("Vice Chair", "Lead"), "Vice Chair");
  assert.equal(roleText([{ team: "Finance", role: "Lead" }, { team: "Vice Chair", role: "Lead" }]), "Vice Chair, Finance team lead");
  assert.equal(one("", "Member"), "Volunteer");
  assert.equal(roleText([{ team: "Design", role: "Member" }, { team: "Finance", role: "Lead" }]), "Finance team lead, Design team member");
  assert.equal(roleText([{ team: "Finance", role: "Member" }, { team: "Finance", role: "Lead" }]), "Finance team lead");
  assert.equal(roleText([{ team: "Finance", role: "Member" }, { team: "Finance", role: "Chairperson" }]), "Chairperson, Finance team member");
  assert.equal(roleText([{ team: "Finance", role: "Member" }, { team: "finance ", role: "member" }]), "Finance team member");
  // "Chair" is what the app calls the person in charge, and what the badge for chairing an event looks for.
  for (const r of ["Chair", "chair", "Chair person", "Event Chair"]) assert.notEqual(one("", r), "Chair");
});

test("names", () => {
  assert.ok(sameName("Nimal Perera", "W. A. Nimal Kumara Perera"));
  assert.ok(sameName("NIMAL  PERERA", "nimal perera"));
  assert.ok(sameName("Tharindu Dissanayaka", "Tharindu Dissanayake"));
  assert.ok(!sameName("Nimal Perera", "Kamal Perera"));
  assert.ok(!sameName("Sachin Silva", "Sachini Silva"));
  assert.ok(namesTouch("Nimal Perera", "Kamal Perera"));
  assert.ok(!namesTouch("Nimal Perera", "Kasun Silva"));
  assert.ok(!namesTouch("", "Kasun Silva"));
});

test("answers of one person come together", () => {
  const people = groupPeople([
    answer({ name: "Nimal Perera", email: "nimal@example.lk", id: "IT99000001", event: "Solace" }),
    answer({ name: "W. Nimal Perera", email: "it99000001@my.sliit.lk", id: "it99000001", number: "990000001.0", event: "Techpulse", role: "Lead" }),
    answer({ name: "Nimal", email: "NIMAL@example.lk", event: "Solace", team: "Design" }),
  ]);
  assert.equal(people.length, 1);
  assert.equal(people[0].name, "W. Nimal Perera");
  assert.deepEqual(people[0].emails, ["nimal@example.lk", "it99000001@my.sliit.lk"]);
  assert.deepEqual(people[0].seats, [{ event: "Solace", role: "Finance team member, Design team member" }, { event: "Techpulse", role: "Finance team lead" }]);
});

test("two people stay apart when only a number, or an address someone else used, ties them", () => {
  // Kamal copied Nimal's member number. Amaya filled the form in for Dilini with her own address.
  const people = groupPeople([
    answer({ name: "Nimal Perera", email: "nimal@example.lk", id: "IT99000001", number: "990000001" }),
    answer({ name: "Kamal Perera", email: "kamal@example.lk", id: "IT99000002", number: "990000001" }),
    answer({ name: "Amaya Silva", email: "amaya@example.lk", id: "IT99000003" }),
    answer({ name: "Dilini Herath", email: "amaya@example.lk", id: "IT99000004" }),
  ]);
  assert.equal(people.length, 4);
  // The number and the address they share no longer say whose events they are.
  assert.equal(dropShared(people), 2);
  assert.deepEqual(people.map((p) => p.memberNumbers), [[], [], [], []]);
  assert.deepEqual(people.map((p) => p.emails.length), [1, 1, 0, 0]);
});

test("a row of the file as it comes out of Excel", () => {
  const headers = ["Timestamp", "Full Name", "SLIIT Registration No", "IEEE Membership Number", "Email Address", "Contact Number", "Enrolled Faculty", "Volunteer Opportunity", "Assigned Team", "Role in Project"];
  const read = (cells: string[]) => readAnswers(headers, [Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ""]))]);
  const [a] = read(["45873.5", " w.a.  NIMAL PERERA ".toUpperCase(), "it99000001", "990000001.0", "Nimal@Example.lk ", "770000000.0", "Faulty of Computing", " Solace ", "Finance", "Member"]).answers;
  assert.deepEqual([a.name, a.phone, a.faculty, a.event], ["W.A. Nimal Perera", "0770000000", "Faculty of Computing", "Solace"]);
  assert.deepEqual([a.studentIds, a.memberNumbers, a.emails], [["IT99000001"], ["990000001"], ["nimal@example.lk"]]);
  // Noon on 4 August 2025, on Sri Lanka's clock.
  assert.equal(a.at?.toISOString(), "2025-08-04T06:30:00.000Z");
  assert.equal(read(["", "Nimal de Silva", "", "", "", "", "", "Solace"]).answers[0].name, "Nimal de Silva");
  // No name, or no event: nothing to keep.
  assert.deepEqual([read(["", "", "", "", "", "", "", "Solace"]).skipped, read(["", "Nimal"]).skipped], [1, 1]);
});

test("a file that is not the form says what is missing", () => {
  const { problem } = readAnswers(["Item", "Price"], [{ Item: "Tea", Price: "50" }]);
  assert.match(problem ?? "", /not the volunteer form/);
});
