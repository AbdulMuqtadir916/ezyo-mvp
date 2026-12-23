import { beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  getUser: vi.fn(),
  setCustomUserClaims: vi.fn(),
}));
vi.mock("@/lib/firebase/admin", () => ({ getAdminAuth: () => auth }));

import { POST } from "./route";

function call(authorization?: string) {
  return POST(
    new Request("http://localhost/api/auth/session", {
      method: "POST",
      headers: authorization ? { authorization } : {},
    }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  auth.verifyIdToken.mockResolvedValue({ uid: "u1", phone_number: "+16505550106" });
  auth.getUser.mockResolvedValue({ customClaims: undefined });
});

it("gives a new user the claim", async () => {
  expect((await call("Bearer good")).status).toBe(204);
  expect(auth.verifyIdToken).toHaveBeenCalledWith("good");
  expect(auth.setCustomUserClaims).toHaveBeenCalledWith("u1", { role: "authenticated" });
});

it("keeps the claims a user already has", async () => {
  auth.getUser.mockResolvedValue({ customClaims: { beta: true } });
  await call("Bearer good");
  expect(auth.setCustomUserClaims).toHaveBeenCalledWith("u1", {
    beta: true,
    role: "authenticated",
  });
});

it("changes nothing when the claim is there", async () => {
  auth.getUser.mockResolvedValue({ customClaims: { role: "authenticated" } });
  expect((await call("Bearer good")).status).toBe(204);
  expect(auth.setCustomUserClaims).not.toHaveBeenCalled();
});

it.each([undefined, "good", "Bearer "])("refuses the header %j", async (header) => {
  expect((await call(header)).status).toBe(401);
  expect(auth.verifyIdToken).not.toHaveBeenCalled();
});

it("refuses a token Firebase does not accept", async () => {
  auth.verifyIdToken.mockRejectedValue(new Error("expired"));
  expect((await call("Bearer bad")).status).toBe(401);
  expect(auth.setCustomUserClaims).not.toHaveBeenCalled();
});

it("refuses a login without a phone number", async () => {
  auth.verifyIdToken.mockResolvedValue({ uid: "u1" });
  expect((await call("Bearer good")).status).toBe(401);
  expect(auth.setCustomUserClaims).not.toHaveBeenCalled();
});
