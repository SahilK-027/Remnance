transformed *= uInkScale;
#ifdef INK_PUSH
transformed += normalize(normal) * inkPush;
#endif
