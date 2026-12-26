"""Save a verified video to a new path without replacing existing media."""

import errno
import os
import shutil


def deliver(stage, target):
    try:
        os.link(stage, target)
        return
    except OSError as exc:
        if exc.errno not in (
            errno.ENOTSUP,
            errno.EOPNOTSUPP,
            errno.EPERM,
            errno.ENOSYS,
            errno.EXDEV,
        ):
            raise

    # Some removable volumes do not support hard links. Keep no-clobber semantics.
    created = None
    try:
        with stage.open("rb") as src, target.open("xb") as dst:
            created = os.fstat(dst.fileno())
            shutil.copyfileobj(src, dst, length=1024 * 1024)
    except BaseException:
        if created is not None and target.exists() and os.path.samestat(target.lstat(), created):
            target.unlink()
        raise
