import ExpertDetailPage, { generateMetadata } from "../app/experts/[id]/page";
const detailQuery = jest.fn(),
  rpc = jest.fn(),
  getUser = jest.fn(),
  galleryQuery = jest.fn();
const loadVideos = jest.fn(),
  ownProfile = jest.fn(),
  loadPosts = jest.fn(),
  getPost = jest.fn();
const unavailable = jest.fn();
jest.mock("react", () => ({
  ...jest.requireActual("react"),
  cache: (fn: unknown) => fn,
}));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
jest.mock("../lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () =>
          table === "public_expert_detail"
            ? { maybeSingle: detailQuery }
            : { order: galleryQuery },
      }),
    }),
    rpc: (...args: unknown[]) => rpc(...args),
    auth: { getUser },
  }),
}));
jest.mock("../app/actions/profile-videos", () => ({
  loadProfileVideos: (...args: unknown[]) => loadVideos(...args),
  ownVideoProfile: () => ownProfile(),
}));
jest.mock("../app/actions/profile-posts", () => ({
  loadProfilePosts: (...args: unknown[]) => loadPosts(...args),
  getProfilePost: (...args: unknown[]) => getPost(...args),
}));
jest.mock("../lib/profile-sharing/access", () => ({
  isProfileId: () => true,
  getUnavailableProfileState: (...args: unknown[]) => unavailable(...args),
}));
jest.mock("../lib/profile-sharing/share-image", () => ({
  getProfileShareImageUrl: () => "/share.jpg",
}));
jest.mock("../lib/profile-evidence/public-reviews", () => ({
  publicItemReviews: async () => new Map(),
}));
jest.mock("../lib/profile-evidence/public-review-count", () => ({
  publicReviewCount: async () => 0,
}));
jest.mock("../lib/profile-versions/public", () => ({
  representativeExpert: (_: unknown, data: unknown) => data,
}));
jest.mock("../components/ProfileActivitySections", () => ({
  profileActivityCards: () => null,
  profileActivityReviewCounts: () => ({}),
  profileActivityEvidenceTitles: () => ({}),
}));
jest.mock("../components/experts/ExpertProfileView", () => ({
  ExpertProfileView: () => null,
}));
jest.mock("../components/experts/ProfileVideoLibrary", () => ({
  ProfileVideoLibrary: () => null,
}));
jest.mock("../components/experts/ProfilePostBoard", () => ({
  ProfilePostBoard: () => null,
}));
jest.mock("../app/experts/[id]/ShareButton", () => ({
  ProfileHeaderActions: () => null,
}));
const id = "11111111-1111-4111-8111-111111111111";
const detail = {
  id,
  display_name: "전문가",
  professions: [],
  specialties: [],
  introduction: "소개",
  licenses: [],
  academic_records: [],
  experiences: [],
  educations: [],
  extra_links: [],
};
const representative = {
  content: { sections: [], activities: [], order: [] },
  gallery: [],
};
beforeEach(() => {
  jest.clearAllMocks();
  detailQuery.mockResolvedValue({ data: { ...detail }, error: null });
  rpc.mockImplementation(async (name: string) => ({
    data: name === "get_representative_profiles" ? [representative] : [],
    error: null,
  }));
  getUser.mockResolvedValue({ data: { user: null } });
  galleryQuery.mockResolvedValue({ data: [] });
  loadVideos.mockResolvedValue({ ok: true, videos: [] });
  ownProfile.mockResolvedValue({ ok: true, profileId: id, canWrite: true });
  loadPosts.mockResolvedValue({ ok: true, posts: [] });
  getPost.mockResolvedValue({ ok: false });
  unavailable.mockResolvedValue(null);
});
const args = () => ({ params: Promise.resolve({ id }) });
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

test("detail, licenses and representative requests start together, preserving missing-profile priority", async () => {
  let resolveDetail!: (result: unknown) => void;
  detailQuery.mockReturnValue(
    new Promise((resolve) => {
      resolveDetail = resolve;
    }),
  );
  rpc.mockRejectedValue(new Error("dependent failure"));
  const result = generateMetadata(args());
  await tick();
  expect(rpc.mock.calls.map((call) => call[0])).toEqual([
    "get_public_license_details",
    "get_representative_profiles",
  ]);
  resolveDetail({ data: null, error: null });
  await expect(result).resolves.toMatchObject({ title: "프로필 안내" });
});

test("valid profiles preserve license-error priority over representative errors", async () => {
  rpc.mockImplementation(async (name: string) => ({
    data: null,
    error: { code: name },
  }));
  await expect(generateMetadata(args())).rejects.toThrow(
    "자격·면허를 불러오지 못했습니다.",
  );
});

test("videos, auth, detail images and public posts start without waiting for each other; unused gallery is skipped", async () => {
  let resolveVideos!: (result: unknown) => void;
  loadVideos.mockReturnValue(
    new Promise((resolve) => {
      resolveVideos = resolve;
    }),
  );
  const result = ExpertDetailPage(args());
  await tick();
  expect(getUser).toHaveBeenCalledTimes(1);
  expect(rpc).toHaveBeenCalledWith("public_profile_detail_images", {
    p_profile: id,
  });
  expect(loadPosts).toHaveBeenCalledWith(id);
  expect(galleryQuery).not.toHaveBeenCalled();
  resolveVideos({ ok: true, videos: [] });
  await result;
});

test.each([null, { id: "different-user" }])(
  "visitors cannot request private videos or posts (%j)",
  async (user) => {
    getUser.mockResolvedValue({ data: { user } });
    if (user)
      ownProfile.mockResolvedValue({
        ok: true,
        profileId: "other-profile",
        canWrite: true,
      });
    await ExpertDetailPage(args());
    expect(loadVideos.mock.calls).toEqual([[id]]);
    expect(loadPosts.mock.calls).toEqual([[id]]);
  },
);

test("only the matching authenticated owner requests private content", async () => {
  getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
  await ExpertDetailPage(args());
  expect(loadVideos.mock.calls).toEqual([[id], [id, true]]);
  expect(loadPosts.mock.calls).toEqual([[id], [id, true]]);
});

test("legacy profiles still query the gallery and missing profiles still return 404", async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  await ExpertDetailPage(args());
  expect(galleryQuery).toHaveBeenCalledTimes(1);
  detailQuery.mockResolvedValue({ data: null, error: null });
  await expect(ExpertDetailPage(args())).rejects.toThrow("NOT_FOUND");
});
