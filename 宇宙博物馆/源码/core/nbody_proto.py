# -*- coding: utf-8 -*-
"""Pro-X · 天文内核原型（Python 验证用）
- 单位：AU / 天 / 太阳质量（G = 0.0002959122082855911 AU^3/(Msun·d^2)）
- 积分器：四阶 Yoshida 辛积分（可逆、长期能量守恒好）
- 测试：图-8 三体舞蹈（已知周期轨道）、能量漂移、闭合误差
"""
import math
import numpy as np

G_AU = 0.0002959122082855911  # AU^3 / (Msun day^2)


def accel(pos, mass, G=G_AU):
    """pos: (N,3) AU, mass: (N,) Msun → (N,3) AU/day^2"""
    d = pos[None, :, :] - pos[:, None, :]          # d[i,j] = r_j - r_i；(N,N,3)
    r2 = (d * d).sum(-1)
    np.fill_diagonal(r2, np.inf)
    inv = 1.0 / (r2 * np.sqrt(r2))
    return G * (d * (mass[None, :] * inv)[:, :, None]).sum(1)


def energy(pos, vel, mass, G=G_AU):
    """总能量（动能 + 势能）"""
    K = 0.5 * (mass * (vel * vel).sum(1)).sum()
    d = pos[:, None, :] - pos[None, :, :]
    r = np.sqrt((d * d).sum(-1)); np.fill_diagonal(r, np.inf)
    U = -G * (mass[:, None] * mass[None, :] / r).sum() / 2
    return K + U


def yoshida4(pos, vel, mass, dt, nsteps, G=G_AU, callback=None):
    """四阶 Yoshida 辛积分（coeffs: w1, w0, w1 …）"""
    w1 = 1.0 / (2.0 - 2.0 ** (1.0 / 3.0))
    w0 = 1.0 - 2.0 * w1
    c = [w1 / 2, (w1 + w0) / 2, (w1 + w0) / 2, w1 / 2]   # 位置步
    d = [w1, w0, w1]                                     # 速度（加速度）步
    p = pos.copy(); v = vel.copy()
    for k in range(nsteps):
        for i in range(3):
            p += c[i] * dt * v
            v += d[i] * dt * accel(p, mass, G)
        p += c[3] * dt * v
        if callback is not None and k % max(1, nsteps // 10) == 0:
            callback(k, p, v)
    return p, v


def test_figure8():
    """经典图-8 三体：G=1, m=1，轨道周期 T=6.32591398"""
    m = np.array([1.0, 1.0, 1.0])
    pos = np.array([[-0.97000436, 0.24308753, 0.0],
                    [ 0.97000436, -0.24308753, 0.0],
                    [ 0.0, 0.0, 0.0]])
    v3 = np.array([-0.93240737, -0.86473146, 0.0])
    vel = np.array([-v3 / 2, -v3 / 2, v3])
    T = 6.32591398
    dt = T / 2000
    n = 2000
    E0 = energy(pos, vel, m, 1.0)
    p, v = yoshida4(pos, vel, m, dt, n, 1.0)
    E1 = energy(p, v, m, 1.0)
    err = np.abs(p - pos).max()
    print('figure-8: E0=%.12f  dE/E=%.3e  max|Δpos| after 1 period=%.3e' % (E0, abs(E1 - E0) / abs(E0), err))


def test_solar_earth():
    """太阳 + 地球（圆轨道近似）→ 1 年后位置误差（相对 Kepler 解析）"""
    m = np.array([1.0, 3.0034896e-6])
    a = 1.0
    v = math.sqrt(G_AU * m[0] / a)
    pos = np.array([[0, 0, 0], [a, 0, 0.0]])
    vel = np.array([[0, 0, 0], [0, v, 0.0]])
    n = 3650; dt = 1.0 / 10
    p, vv = yoshida4(pos, vel, m, dt, n, G_AU)
    # 1 年后地球 x/y
    x, y = p[1, 0], p[1, 1]
    print('solar+earth 365d: r=%.10f AU (expect ~1), phase=%.4f deg' % (math.hypot(x, y), math.degrees(math.atan2(y, x))))


if __name__ == '__main__':
    test_figure8()
    test_solar_earth()
