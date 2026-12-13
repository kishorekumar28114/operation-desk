const authService = require("../services/authService");

async function register(req, res) {
  const user = await authService.register(req.validated.body);
  return res.status(201).json({ success: true, data: { user } });
}

async function login(req, res) {
  const result = await authService.login(req.validated.body);
  return res.status(200).json({
    success: true,
    data: { token: result.token, user: result.user },
  });
}

async function me(req, res) {
  return res.status(200).json({ success: true, data: { user: req.user } });
}

module.exports = { login, me, register };
