import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ checkRides: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/riders/rides", () => ({ checkRides: mocks.checkRides }));

import { POST as partnerCalls } from "./[partner]/route";
import { POST as databaseCalls } from "./rides/route";

const request = (headers: Record<string, string>, body?: string) =>
  new Request("http://localhost/api/hooks", { method: "POST", headers, body });

beforeEach(() => {
  mocks.checkRides.mockReset();
  vi.stubEnv("DATABASE_WEBHOOK_SECRET", "test-secret");
  vi.stubEnv("BORZO_CALLBACK_SECRET", "borzo-secret");
});
afterEach(() => vi.unstubAllEnvs());

describe("the call of the database", () => {
  const call = (login: string) =>
    databaseCalls(request({ authorization: login }));

  it("looks after all open rides", async () => {
    expect((await call("Bearer test-secret")).status).toBe(204);
    expect(mocks.checkRides).toHaveBeenCalledExactlyOnceWith();
  });

  it.each(["", "test-secret", "Bearer wrong", "Bearer "])(
    "needs the secret, not %j",
    async (login) => {
      expect((await call(login)).status).toBe(401);
      expect(mocks.checkRides).not.toHaveBeenCalled();
    },
  );
});

describe("a message of Borzo", () => {
  const send = (body: string, secret = "borzo-secret") =>
    call(
      "borzo",
      request(
        {
          "x-dv-signature": createHmac("sha256", secret)
            .update(body)
            .digest("hex"),
        },
        body,
      ),
    );
  const call = (partner: string, message: Request) =>
    partnerCalls(message, { params: Promise.resolve({ partner }) });
  const message = JSON.stringify({ delivery: { order_id: 7, status: "new" } });

  it("makes us ask how this ride is doing", async () => {
    expect((await send(message)).status).toBe(200);
    expect(mocks.checkRides).toHaveBeenCalledExactlyOnceWith({
      partner: "borzo",
      ref: "7",
    });
  });

  it("is refused when somebody else has sent it", async () => {
    expect((await send(message, "other")).status).toBe(401);
    expect((await call("borzo", request({}, message))).status).toBe(401);
    expect(mocks.checkRides).not.toHaveBeenCalled();
  });

  it.each(["someone", "constructor"])("needs a partner, not %s", async (id) => {
    expect((await call(id, request({}, message))).status).toBe(404);
  });

  it("can be about something without a booking", async () => {
    expect((await send("{}")).status).toBe(200);
    expect(mocks.checkRides).not.toHaveBeenCalled();
  });

  it("comes again when we could not look", async () => {
    mocks.checkRides.mockRejectedValue(new Error("The database is down."));
    await expect(send(message)).rejects.toThrow("The database is down.");
  });
});
