import { strict as assert } from "node:assert";
import { test } from "node:test";
import { GUEST_RELOAD_MS, schedulePageDeadline } from "../src/lib/page-deadline";

class PageVisibility extends EventTarget {
  hidden = false;
  show() { this.hidden = false; this.dispatchEvent(new Event("visibilitychange")); }
}

test("visitante atinge o prazo em cinco minutos, sem antecipar nem repetir a ação", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
  const page = new PageVisibility();
  let calls = 0;
  const cancel = schedulePageDeadline(Date.now() + GUEST_RELOAD_MS, () => calls++, page);
  t.mock.timers.tick(299999);
  assert.equal(calls, 0);
  t.mock.timers.tick(1);
  assert.equal(calls, 1);
  page.show(); t.mock.timers.tick(GUEST_RELOAD_MS);
  assert.equal(calls, 1);
  cancel();
});
test("login cancela o prazo do visitante sem recarregar depois", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 0 });
  const page = new PageVisibility();
  let calls = 0;
  const cancel = schedulePageDeadline(Date.now() + GUEST_RELOAD_MS, () => calls++, page);
  t.mock.timers.tick(60000); cancel();
  t.mock.timers.tick(GUEST_RELOAD_MS); page.show();
  assert.equal(calls, 0);
});
test("aba suspensa confere o prazo vencido assim que volta a ficar visível", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 0 });
  const page = new PageVisibility(); page.hidden = true;
  let calls = 0;
  const cancel = schedulePageDeadline(GUEST_RELOAD_MS, () => calls++, page);
  // Avança o relógio sem executar o temporizador, como em uma aba suspensa.
  t.mock.timers.setTime(GUEST_RELOAD_MS + 1000);
  assert.equal(calls, 0); page.show();
  assert.equal(calls, 1);
  t.mock.timers.tick(1); assert.equal(calls, 1);
  cancel();
});
test("sessão respeita a expiração absoluta de dez horas e aceita prazo já vencido", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
  let calls = 0;
  const cancel = schedulePageDeadline(Date.now() + 10 * 60 * 60 * 1000, () => calls++);
  t.mock.timers.tick(10 * 60 * 60 * 1000 - 1); assert.equal(calls, 0);
  t.mock.timers.tick(1); assert.equal(calls, 1); cancel();
  schedulePageDeadline(Date.now() - 1, () => calls++);
  t.mock.timers.tick(0); assert.equal(calls, 2);
});
