using System.Collections.Generic;
using InkDestiny.Core;
using UnityEngine;

namespace InkDestiny.Scene2D3D
{
    /// <summary>
    /// Smooth 2D/3D Hybrid Camera Rig supporting:
    /// - Sweeping poetic Intro orbit showcasing the moonlit pavilion
    /// - First-Person immersive roaming (head bob) & Third-Person scenic roaming
    /// - WASD + Click-to-Move with smooth obstacle sliding
    /// - Cinematic NPC & Clue focus framing tailored for 2D portrait + dialogue overlay
    /// </summary>
    public sealed class HybridCameraRig : MonoBehaviour
    {
        public Vector3 PlayerPos { get; private set; } = new Vector3(0f, 0f, 6.2f);
        public float PlayerYawDeg { get; private set; } = 180f;
        public bool DidDragSincePointerDown { get; private set; }

        private Camera _camera;
        private Transform _playerAvatar;
        private IReadOnlyList<ObstacleBounds> _colliders;

        private CameraViewMode _mode = CameraViewMode.ThirdPerson;
        private float _camYawRad;
        private float _camPitchRad = 0.16f;
        private float _camDist = 7.6f;

        private Vector3? _moveTarget;
        private Vector3? _focusCamPos;
        private Vector3? _focusLookAt;

        private Vector3 _smoothCamPos = new Vector3(0f, 3.0f, 13.6f);
        private Vector3 _smoothLookAt = new Vector3(0f, 2.0f, -1.2f);
        private bool _dragging;
        private Vector3 _lastMousePos;
        private Vector3 _pointerDownPos;

        public void Initialize(Camera cam, Transform playerAvatar, IReadOnlyList<ObstacleBounds> colliders)
        {
            _camera = cam;
            _playerAvatar = playerAvatar;
            _colliders = colliders;
        }

        public void SetMode(CameraViewMode mode) => _mode = mode;

        public void SetMoveTarget(Vector3 worldPoint)
        {
            if (_focusCamPos.HasValue) return;
            _moveTarget = ClampWalkable(worldPoint);
        }

        public void FocusOn(Vector3 targetWorldPos, float dist, float heightOffset, float lookHeightOffset)
        {
            var dir = PlayerPos - targetWorldPos;
            dir.y = 0f;
            dir = dir.sqrMagnitude < 0.05f ? Vector3.forward : dir.normalized;
            _focusCamPos = targetWorldPos + dir * dist + Vector3.up * heightOffset;
            _focusLookAt = targetWorldPos + Vector3.up * lookHeightOffset;
            _moveTarget = null;
        }

        public void ClearFocus()
        {
            _focusCamPos = null;
            _focusLookAt = null;
        }

        public void ResetRig()
        {
            PlayerPos = new Vector3(0f, 0f, 6.2f);
            PlayerYawDeg = 180f;
            _camYawRad = 0f;
            _camPitchRad = 0.16f;
            _camDist = 7.6f;
            _moveTarget = null;
            ClearFocus();
        }

        private Vector3 ClampWalkable(Vector3 pos)
        {
            if (pos.z > 4.35f)
            {
                pos.x = Mathf.Clamp(pos.x, -1.35f, 1.35f);
                pos.z = Mathf.Clamp(pos.z, 4.35f, 8.6f);
            }
            else
            {
                pos.x = Mathf.Clamp(pos.x, -6.1f, 6.1f);
                pos.z = Mathf.Clamp(pos.z, -6.35f, 4.35f);
            }

            if (_colliders != null)
            {
                const float pad = 0.34f;
                for (var i = 0; i < _colliders.Count; i++)
                {
                    var c = _colliders[i];
                    if (pos.x > c.MinX - pad && pos.x < c.MaxX + pad &&
                        pos.z > c.MinZ - pad && pos.z < c.MaxZ + pad)
                    {
                        var dL = Mathf.Abs(pos.x - (c.MinX - pad));
                        var dR = Mathf.Abs(c.MaxX + pad - pos.x);
                        var dB = Mathf.Abs(pos.z - (c.MinZ - pad));
                        var dF = Mathf.Abs(c.MaxZ + pad - pos.z);
                        var m = Mathf.Min(Mathf.Min(dL, dR), Mathf.Min(dB, dF));
                        if (Mathf.Approximately(m, dL)) pos.x = c.MinX - pad;
                        else if (Mathf.Approximately(m, dR)) pos.x = c.MaxX + pad;
                        else if (Mathf.Approximately(m, dB)) pos.z = c.MinZ - pad;
                        else pos.z = c.MaxZ + pad;
                    }
                }
            }

            pos.y = 0f;
            return pos;
        }

        public void Tick(float elapsed, float dt, bool started, bool canMove)
        {
            if (_camera == null) return;

            // Pointer orbit & zoom
            if (Input.GetMouseButtonDown(0) || Input.GetMouseButtonDown(1))
            {
                _dragging = true;
                DidDragSincePointerDown = false;
                _lastMousePos = Input.mousePosition;
                _pointerDownPos = Input.mousePosition;
            }
            if (Input.GetMouseButtonUp(0) || Input.GetMouseButtonUp(1))
            {
                _dragging = false;
            }
            if (_dragging && started && !_focusCamPos.HasValue)
            {
                var delta = Input.mousePosition - _lastMousePos;
                _lastMousePos = Input.mousePosition;
                if ((Input.mousePosition - _pointerDownPos).magnitude > 6f) DidDragSincePointerDown = true;
                _camYawRad -= delta.x * 0.0052f;
                _camPitchRad = Mathf.Clamp(_camPitchRad - delta.y * 0.0042f, 0.05f, 0.85f);
            }

            if (started && !_focusCamPos.HasValue && _mode == CameraViewMode.ThirdPerson)
            {
                var scroll = Input.mouseScrollDelta.y;
                if (Mathf.Abs(scroll) > 0.01f)
                {
                    _camDist = Mathf.Clamp(_camDist - scroll * 0.45f, 3.4f, 11.5f);
                }
            }

            // Intro cinematic orbit
            if (!started)
            {
                var angle = elapsed * 0.13f;
                _camera.transform.position = new Vector3(
                    Mathf.Sin(angle) * 11.4f,
                    4.4f + Mathf.Sin(elapsed * 0.25f) * 0.35f,
                    Mathf.Cos(angle) * 11.4f - 1.3f
                );
                _camera.transform.LookAt(new Vector3(0f, 1.85f, -1.8f));
                if (_playerAvatar != null) _playerAvatar.gameObject.SetActive(false);
                return;
            }

            // WASD + Click-to-Move roaming
            var speed = 0f;
            if (canMove && !_focusCamPos.HasValue)
            {
                var forward = new Vector3(-Mathf.Sin(_camYawRad), 0f, -Mathf.Cos(_camYawRad));
                var right = new Vector3(Mathf.Cos(_camYawRad), 0f, -Mathf.Sin(_camYawRad));
                var move = Vector3.zero;
                if (Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow)) move += forward;
                if (Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow)) move -= forward;
                if (Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow)) move += right;
                if (Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow)) move -= right;

                if (move.sqrMagnitude > 0.001f)
                {
                    _moveTarget = null;
                    move.Normalize();
                    PlayerPos = ClampWalkable(PlayerPos + move * (4.4f * dt));
                    PlayerYawDeg = Mathf.LerpAngle(PlayerYawDeg, Mathf.Atan2(move.x, move.z) * Mathf.Rad2Deg, dt * 10f);
                    speed = 4.4f;
                }
                else if (_moveTarget.HasValue)
                {
                    var toTarget = _moveTarget.Value - PlayerPos;
                    toTarget.y = 0f;
                    var dist = toTarget.magnitude;
                    if (dist < 0.16f)
                    {
                        _moveTarget = null;
                    }
                    else
                    {
                        var dir = toTarget / dist;
                        PlayerPos = ClampWalkable(PlayerPos + dir * Mathf.Min(dist, 4.6f * dt));
                        PlayerYawDeg = Mathf.LerpAngle(PlayerYawDeg, Mathf.Atan2(dir.x, dir.z) * Mathf.Rad2Deg, dt * 10f);
                        speed = 4.6f;
                    }
                }
            }

            if (_playerAvatar != null)
            {
                _playerAvatar.gameObject.SetActive(_mode == CameraViewMode.ThirdPerson && !_focusCamPos.HasValue);
                var bob = Mathf.Min(1f, speed / 3.5f) * Mathf.Abs(Mathf.Sin(elapsed * 8.2f)) * 0.045f;
                _playerAvatar.position = PlayerPos + Vector3.up * bob;
                _playerAvatar.rotation = Quaternion.Euler(0f, PlayerYawDeg, 0f);
            }

            Vector3 desiredPos, desiredLook;
            if (_focusCamPos.HasValue && _focusLookAt.HasValue)
            {
                desiredPos = _focusCamPos.Value;
                desiredLook = _focusLookAt.Value;
            }
            else if (_mode == CameraViewMode.FirstPerson)
            {
                var headBob = Mathf.Min(1f, speed / 3.5f) * Mathf.Sin(elapsed * 8.4f) * 0.035f;
                desiredPos = PlayerPos + Vector3.up * (1.58f + headBob);
                var lookDir = new Vector3(
                    -Mathf.Sin(_camYawRad) * Mathf.Cos(_camPitchRad - 0.12f),
                    -Mathf.Sin(_camPitchRad - 0.18f),
                    -Mathf.Cos(_camYawRad) * Mathf.Cos(_camPitchRad - 0.12f)
                );
                desiredLook = desiredPos + lookDir * 6f;
            }
            else
            {
                var horiz = Mathf.Cos(_camPitchRad) * _camDist;
                var vert = Mathf.Sin(_camPitchRad) * _camDist;
                desiredPos = new Vector3(
                    PlayerPos.x + Mathf.Sin(_camYawRad) * horiz,
                    PlayerPos.y + 1.75f + vert,
                    PlayerPos.z + Mathf.Cos(_camYawRad) * horiz
                );
                desiredLook = new Vector3(
                    PlayerPos.x - Mathf.Sin(_camYawRad) * 1.8f,
                    PlayerPos.y + 1.95f,
                    PlayerPos.z - Mathf.Cos(_camYawRad) * 1.8f
                );
            }

            var damp = 1f - Mathf.Exp(-7.0f * dt);
            _smoothCamPos = Vector3.Lerp(_smoothCamPos, desiredPos, damp);
            _smoothLookAt = Vector3.Lerp(_smoothLookAt, desiredLook, damp);
            _camera.transform.position = _smoothCamPos;
            _camera.transform.LookAt(_smoothLookAt);
        }
    }
}
