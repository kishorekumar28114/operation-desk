const AppError = require("../utils/AppError");
const userService = require("../services/userService");

async function list(req, res) {
  const result = await userService.listUsers(req.validated?.query || req.query);
  return res.status(200).json({ success: true, data: result });
}

async function get(req, res) {
  const { id } = req.validated.params;
  if (!["Admin", "Manager"].includes(req.user.role) && id !== req.user.id) {
    throw new AppError("You do not have permission to view this user", 403, "FORBIDDEN");
  }
  const user = await userService.getUser(id);
  return res.status(200).json({ success: true, data: { user } });
}

async function updateOwn(req, res) {
  if (req.validated.params.id !== req.user.id) {
    throw new AppError("You may only update your own profile", 403, "FORBIDDEN");
  }
  const user = await userService.updateOwnProfile(req.user.id, req.validated.body);
  return res.status(200).json({ success: true, data: { user } });
}

async function changeRole(req, res) {
  const user = await userService.changeUserRole(
    req.user.id,
    req.validated.params.id,
    req.validated.body.role,
  );
  return res.status(200).json({ success: true, data: { user } });
}

module.exports = { changeRole, get, list, updateOwn };
