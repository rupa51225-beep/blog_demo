import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as FacebookStrategy } from "passport-facebook";
import prisma from "./prisma.js";

// ── Helpers ────────────────────────────────────────────────────────────────────
const isPlaceholder = (val) =>
  !val || val.startsWith("YOUR_") || val.trim() === "";

export const googleEnabled = () =>
  !isPlaceholder(process.env.GOOGLE_CLIENT_ID) &&
  !isPlaceholder(process.env.GOOGLE_CLIENT_SECRET);

export const facebookEnabled = () =>
  !isPlaceholder(process.env.FACEBOOK_APP_ID) &&
  !isPlaceholder(process.env.FACEBOOK_APP_SECRET);

// ── Serialize / Deserialize ───────────────────────────────────────────────────
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// ── Shared find-or-create helper ──────────────────────────────────────────────
export const findOrCreate = async (email, displayName, avatarUrl, oauthKey, emailVerified = true) => {
  let user = await prisma.user.findUnique({ where: { email } });
  if (user && !emailVerified) {
    // Prevent unverified OAuth emails from auto-linking to an existing account
    return null;
  }
  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        username: displayName || email.split("@")[0],
        avatarUrl: avatarUrl || null,
        password: oauthKey,
      },
    });
  } else if (avatarUrl && !user.avatarUrl) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl },
    });
  }
  return user;
};

// ── Google Strategy — always registered ──────────────────────────────────────
// Strategy is always registered so Passport knows about it.
// Actual credentials are validated at runtime in the route middleware.
passport.use(
  "google",
  new GoogleStrategy(
    {
      clientID:     process.env.GOOGLE_CLIENT_ID     || "placeholder",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "placeholder",
      callbackURL:
        (process.env.APP_URL || "http://localhost:3500") +
        "/auth/google/callback",
    },
    async (_at, _rt, profile, done) => {
      try {
        const email =
          profile.emails && profile.emails[0]
            ? profile.emails[0].value
            : profile.id + "@google.oauth";

        const emailVerified = profile._json?.email_verified !== false;
        const user = await findOrCreate(
          email,
          profile.displayName,
          profile.photos && profile.photos[0] ? profile.photos[0].value : null,
          "oauth_google_" + profile.id,
          emailVerified
        );

        if (!user) return done(null, false, { message: "Unverified OAuth email cannot link to existing account." });
        if (user.isBanned) return done(null, false, { message: "Account banned." });
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

// ── Facebook Strategy — always registered ────────────────────────────────────
passport.use(
  "facebook",
  new FacebookStrategy(
    {
      clientID:     process.env.FACEBOOK_APP_ID     || "placeholder",
      clientSecret: process.env.FACEBOOK_APP_SECRET || "placeholder",
      callbackURL:
        (process.env.APP_URL || "http://localhost:3500") +
        "/auth/facebook/callback",
      profileFields: ["id", "displayName", "emails", "photos"],
    },
    async (_at, _rt, profile, done) => {
      try {
        const email =
          profile.emails && profile.emails[0]
            ? profile.emails[0].value
            : profile.id + "@facebook.oauth";

        const user = await findOrCreate(
          email,
          profile.displayName,
          profile.photos && profile.photos[0] ? profile.photos[0].value : null,
          "oauth_facebook_" + profile.id
        );

        if (user.isBanned) return done(null, false, { message: "Account banned." });
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

export default passport;
