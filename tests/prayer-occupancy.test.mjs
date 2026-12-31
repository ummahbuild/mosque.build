import test from"node:test";import assert from"node:assert/strict";import fs from"node:fs";import{blankPrayerOccupancyStudy,createOccupancyLayout,occupancyGaps,reviewOccupancy,safePrayerOccupancyStudy}from"../apps/web/lib/prayer-occupancy.ts";
const room={id:"prayer-hall",name:"Prayer hall",x:1,y:2,width:12,depth:10,kind:"prayer"};
test("occupancy study is bounded portable and renderer neutral",()=>{const value=safePrayerOccupancyStudy({attendance:99999,personWidthM:-1,rowPitchM:99,aisleCount:99,wheelchairPositions:-4});assert.equal(value.attendance,5000);assert.equal(value.personWidthM,.45);assert.equal(value.rowPitchM,2.2);assert.equal(value.aisleCount,6);assert.equal(value.wheelchairPositions,0);assert.doesNotMatch(fs.readFileSync("apps/web/lib/prayer-occupancy.ts","utf8"),/from ["']three|THREE\./)});
test("layout creates aligned rows feet and bounded capacity",()=>{const study={...blankPrayerOccupancyStudy(),attendance:100,personWidthM:.6,rowPitchM:1,frontClearM:1,rearClearM:1,sideClearM:1,aisleCount:1,aisleWidthM:1,wheelchairPositions:2,seatedPositions:3},layout=createOccupancyLayout(room,study);assert.equal(layout.rows,8);assert.equal(layout.placesPerRow,15);assert.equal(layout.capacity,120);assert.equal(layout.placed,100);assert.equal(layout.overflow,0);assert.equal(layout.points[0].kind,"wheelchair");assert.equal(layout.points[2].kind,"seated");assert.equal(layout.points[5].kind,"standing");for(const point of layout.points)assert.equal(point.feet[0][1],point.feet[1][1])});
test("overflow and volume arithmetic remain explicit",()=>{const study={...blankPrayerOccupancyStudy(),attendance:500},layout=createOccupancyLayout(room,study,5);assert.equal(layout.overflow,500-layout.capacity);assert.equal(layout.volumePerPersonM3,room.width*room.depth*5/layout.placed);assert.match(occupancyGaps(study,layout).join(" "),/overflow/)});
test("workspace drives instanced Three occupancy and states boundaries",()=>{const ui=fs.readFileSync("apps/web/components/prayer-occupancy-studio.tsx","utf8"),viewer=fs.readFileSync("apps/web/components/three-schematic-viewer.tsx","utf8"),page=fs.readFileSync("apps/web/app/design/page.tsx","utf8"),pkg=fs.readFileSync("apps/web/lib/project-package.ts","utf8");for(const term of["Simulate arrival and line-up","Room volume / person","shared foot-alignment datum","wheelchairPositions","aria-live=\"polite\""])assert.ok(ui.includes(term));for(const term of["InstancedMesh","CapsuleGeometry","occupancy-change","footPoints"])assert.ok(viewer.includes(term));assert.match(page,/PrayerOccupancyStudio/);assert.match(pkg,/prayerOccupancy/)})

const smallHall = {...room, width:5, depth:5};

test("requests above attendance leave positions unplaced even with spare capacity", () => {
  const study = {...blankPrayerOccupancyStudy(), attendance:1, wheelchairPositions:4, seatedPositions:4};
  const layout = createOccupancyLayout(smallHall, study);
  assert.equal(layout.capacity, 3);
  assert.equal(layout.overflow, 0);
  assert.deepEqual(layout.points.map(point => point.kind), ["wheelchair"]);
  const {positions, gaps, markerStatus} = reviewOccupancy(study, layout);
  assert.deepEqual(positions, [
    {kind:"wheelchair", requested:4, placed:1},
    {kind:"seated", requested:4, placed:0},
    {kind:"standing", requested:0, placed:0},
  ]);
  assert.equal(markerStatus, "3 of 4 wheelchair positions unplaced. 4 of 4 seated positions unplaced.");
  assert.deepEqual(occupancyGaps(study, layout), gaps);
  assert.ok(gaps.includes("Wheelchair and seated requests exceed attendance by 7"));
  assert.ok(gaps.includes("3 of 4 wheelchair positions unplaced"));
  assert.ok(gaps.includes("4 of 4 seated positions unplaced"));
  assert.doesNotMatch(gaps.join(" "), /standing/);
});

test("the same overflow can leave different positions unplaced", () => {
  for (const [wheelchair, seated, expected] of [
    [4, 4, ["1 of 4 wheelchair positions unplaced", "4 of 4 seated positions unplaced"]],
    [2, 2, ["1 of 2 seated positions unplaced", "4 of 4 standing positions unplaced"]],
    [1, 1, ["5 of 6 standing positions unplaced"]],
  ]) {
    const study = {...blankPrayerOccupancyStudy(), attendance:8, wheelchairPositions:wheelchair, seatedPositions:seated};
    const layout = createOccupancyLayout(smallHall, study);
    assert.equal(layout.overflow, 5);
    const gaps = occupancyGaps(study, layout);
    assert.match(gaps.join(" "), /overflow/);
    assert.doesNotMatch(gaps.join(" "), /exceed attendance/);
    assert.deepEqual(gaps.filter(gap => gap.includes("unplaced")), expected);
  }
});

test("no markers fit, then an exact fit clears the placement gaps", () => {
  const study = {...blankPrayerOccupancyStudy(), attendance:3, wheelchairPositions:1, seatedPositions:1};
  const blocked = {...study, frontClearM:5};
  const gaps = occupancyGaps(blocked, createOccupancyLayout(smallHall, blocked));
  assert.deepEqual(gaps.filter(gap => gap.includes("unplaced")), [
    "1 of 1 wheelchair position unplaced",
    "1 of 1 seated position unplaced",
    "1 of 1 standing position unplaced",
  ]);
  const {gaps:fitted, markerStatus} = reviewOccupancy(study, createOccupancyLayout(smallHall, study));
  assert.equal(markerStatus, "No markers missing.");
  assert.doesNotMatch(fitted.join(" "), /unplaced|exceed attendance|overflow/);
  assert.match(fitted.join(" "), /community review/);
});

test("zero attendance and a recorded review do not hide requested positions", () => {
  const study = {...blankPrayerOccupancyStudy(), attendance:0, wheelchairPositions:1, seatedPositions:0,
    reviewState:"community-reviewed", reviewerRole:"Community reviewer"};
  const layout = createOccupancyLayout(room, study);
  assert.equal(layout.placed, 0);
  assert.equal(layout.overflow, 0);
  assert.deepEqual(occupancyGaps(study, layout), [
    "Wheelchair and seated requests exceed attendance by 1",
    "1 of 1 wheelchair position unplaced",
  ]);
});
