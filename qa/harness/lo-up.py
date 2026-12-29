# Turns on 127.0.0.1 in a fresh network namespace (run-all.sh), without needing iproute2
import fcntl, socket, struct
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
r = fcntl.ioctl(s, 0x8913, struct.pack('16sh', b'lo', 0))
fcntl.ioctl(s, 0x8914, struct.pack('16sh', b'lo', struct.unpack('16sh', r)[1] | 1))
