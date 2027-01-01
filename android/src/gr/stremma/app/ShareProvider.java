package gr.stremma.app;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.*;

/** Δίνει σε άλλες εφαρμογές μόνο ανάγνωση των αρχείων που κοινοποιεί ο χρήστης. */
public class ShareProvider extends ContentProvider {
    static File dir(Context c) { File d = new File(c.getCacheDir(), "share"); d.mkdirs(); return d; }
    private File file(Uri u) { return new File(dir(getContext()), new File(u.getLastPathSegment()).getName()); }
    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException("read only");
        return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
        File f = file(u);
        MatrixCursor c = new MatrixCursor(new String[]{"_display_name", "_size"});
        c.addRow(new Object[]{f.getName(), f.length()});
        return c;
    }
    @Override public String getType(Uri u) { return u.getLastPathSegment().endsWith(".kml") ? "application/vnd.google-earth.kml+xml" : "application/octet-stream"; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
