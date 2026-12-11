export type Author = {
  uid: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarColor: string;
};

export type Follow = {
  followerId: string;
  followedId: string;
  createdAt: string;
};
