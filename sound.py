"""Deterministic stereo design, 48 kHz. Times follow flight.mm."""
import numpy as np
import wave
rng=np.random.default_rng(1542)
rate=48000
n=33*rate
t=np.arange(n)/rate
def noise(low,high):
    f=np.fft.rfftfreq(n,1/rate)
    band=(1-np.exp(-(f/low)**4))*np.exp(-(f/high)**2)
    sig=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*band)
    return sig/sig.std()
def ramp(a,b):
    x=np.clip((t-a)/(b-a),0,1)
    return x*x*(3-2*x)
def pulse(start,decay):
    return ramp(start,start+.012)*np.exp(-np.maximum(t-start,0)/decay)
rumble=noise(22,79)
roar=noise(55,340)
flutter=noise(2,12)
power=ramp(9.15,9.52)*(1-ramp(24.07,24.68))*(.68+.29*ramp(17,22)+.14*flutter)
crackle=np.tanh(2.6*noise(40,1400))**9
channels=[]
for side in [-1,1]:
    air=noise(90,1600)*.019+noise(26,230)*.032
    air*=.66+.72*ramp(0,5)-.8*ramp(8,13)+.11*noise(.15,1)
    motor=(.36*rumble+.183*roar+.077*noise(200,3400)+.12*crackle+.054*noise(15,88))
    sound=air+np.tanh(motor*1.45)*power
    sound+=pulse(9.23,.74)*(.4*rumble+.13*noise(80,2500))
    sound+=.16*pulse(24.14,1.32)*noise(25,150)
    for at,gain in [(22.95,.067),(24.01,.35),(24.18,.19),(24.63,.095)]:
        x=t-at-side*.003
        impact=sum(np.sin(2*np.pi*f*x)*np.exp(-np.maximum(x,0)*d) for f,d in [(62,4),(109,6),(361,7),(797,12),(1781,20)])
        sound+=gain*(impact*.38*pulse(at,.85)+noise(170,5000)*pulse(at,.07))
    sound+=.058*noise(760,8200)*ramp(24,24.53)*(1-ramp(25,30))
    sound+=.095*np.roll(sound,8701+side*520)+.048*np.roll(sound,15102-side*780)
    channels.append(np.tanh(sound*1.38)*ramp(0,.3)*(1-ramp(31.5,33)))
with wave.open('sound.wav','wb') as out:
    out.setparams((2,2,rate,0,'NONE','NONE'))
    out.writeframes((np.stack(channels,axis=1)*31000).astype('<i2').tobytes())
