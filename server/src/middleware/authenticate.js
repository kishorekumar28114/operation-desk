const jwt = require("jsonwebtoken");
const AppError = require("../utils/AppError");
const env = require("../config/env");
const User = require("../models/User");

async function authenticate(req, res, next) {
  const authorization = req.get("authorization");
  const [scheme, token, extra] = authorization ? authorization.split(" ") : [];

  if (scheme !== "Bearer" || !token || extra) {
    return next(new AppError("Authentication required", 401, "UNAUTHENTICATED"));
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtAccessSecret);
  } catch {
    return next(new AppError("Authentication required", 401, "UNAUTHENTICATED"));
  }

  if (typeof payload !== "object" || typeof payload.sub !== "string") {
    return next(new AppError("Authentication required", 401, "UNAUTHENTICATED"));
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return next(new AppError("Authentication required", 401, "UNAUTHENTICATED"));
  }
  req.user = user;
  return next();
}

module.exports = authenticate;
