# ==============================================================================
# Aegis Browser Windows Taskbar & AppUserModelID Helper
# Uses native Win32 Shell COM (SHGetPropertyStoreForWindow + IPersistFile) so
# Windows 10/11 Taskbar permanently displays aegis.ico, groups windows under
# "Aegis Browser", and pins Aegis.vbs instead of raw chrome.exe.
# ==============================================================================

$AegisTaskbarCSharp = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class AegisWin32Taskbar
{
    private const ushort VT_LPWSTR = 31;
    private const uint STGM_READWRITE = 2;

    private static readonly Guid IID_IPropertyStore = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
    private static readonly Guid CLSID_ShellLink = new Guid("00021401-0000-0000-C000-000000000046");
    private static readonly Guid FMTID_AppUserModel = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    private struct PROPERTYKEY
    {
        public Guid fmtid;
        public uint pid;
        public PROPERTYKEY(Guid f, uint p) { fmtid = f; pid = p; }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct PROPVARIANT
    {
        public ushort vt;
        public ushort wReserved1;
        public ushort wReserved2;
        public ushort wReserved3;
        public IntPtr pwszVal;
        public IntPtr pad;
    }

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IPropertyStore
    {
        int GetCount(out uint cProps);
        int GetAt(uint iProp, out PROPERTYKEY pkey);
        int GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
        int SetValue(ref PROPERTYKEY key, ref PROPVARIANT pv);
        int Commit();
    }

    [ComImport, Guid("0000010B-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IPersistFile
    {
        int GetClassID(out Guid pClassID);
        [PreserveSig] int IsDirty();
        int Load([MarshalAs(UnmanagedType.LPWStr)] string pszFileName, uint dwMode);
        int Save([MarshalAs(UnmanagedType.LPWStr)] string pszFileName, [MarshalAs(UnmanagedType.Bool)] bool fRemember);
        int SaveCompleted([MarshalAs(UnmanagedType.LPWStr)] string pszFileName);
        int GetCurFile(out IntPtr ppszFileName);
    }

    private delegate bool EnumWindowsProc(IntPtr hwnd, IntPtr lParam);

    [DllImport("shell32.dll")]
    private static extern int SHGetPropertyStoreForWindow(IntPtr hwnd, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IPropertyStore ppv);

    [DllImport("ole32.dll")]
    private static extern int PropVariantClear(ref PROPVARIANT pvar);

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassNameW(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    private static void SetPropString(IPropertyStore store, uint pid, string value)
    {
        if (string.IsNullOrEmpty(value)) return;
        PROPERTYKEY key = new PROPERTYKEY(FMTID_AppUserModel, pid);
        PROPVARIANT pv = new PROPVARIANT();
        pv.vt = VT_LPWSTR;
        pv.pwszVal = Marshal.StringToCoTaskMemUni(value);
        try
        {
            store.SetValue(ref key, ref pv);
        }
        finally
        {
            PropVariantClear(ref pv);
        }
    }

    public static bool SetShortcutAppUserModelId(string shortcutPath, string appId)
    {
        object comObj = null;
        try
        {
            Type shellLinkType = Type.GetTypeFromCLSID(CLSID_ShellLink);
            comObj = Activator.CreateInstance(shellLinkType);
            IPersistFile pf = (IPersistFile)comObj;
            pf.Load(shortcutPath, STGM_READWRITE);
            IPropertyStore store = (IPropertyStore)comObj;
            SetPropString(store, 5, appId);
            store.Commit();
            pf.Save(shortcutPath, true);
            return true;
        }
        catch
        {
            return false;
        }
        finally
        {
            if (comObj != null) Marshal.ReleaseComObject(comObj);
        }
    }

    public static IntPtr[] FindChromiumWindowsForPids(uint[] pids)
    {
        HashSet<uint> pidSet = new HashSet<uint>(pids);
        List<IntPtr> matches = new List<IntPtr>();
        EnumWindows((hwnd, lParam) =>
        {
            if (!IsWindowVisible(hwnd)) return true;
            uint winPid;
            GetWindowThreadProcessId(hwnd, out winPid);
            if (!pidSet.Contains(winPid)) return true;
            StringBuilder cls = new StringBuilder(128);
            GetClassNameW(hwnd, cls, cls.Capacity);
            string clsName = cls.ToString();
            if (clsName.StartsWith("Chrome_WidgetWin", StringComparison.OrdinalIgnoreCase))
            {
                matches.Add(hwnd);
            }
            return true;
        }, IntPtr.Zero);
        return matches.ToArray();
    }

    public static bool BrandWindow(IntPtr hwnd, string appId, string displayName, string iconPath, string relaunchCommand)
    {
        try
        {
            Guid iid = IID_IPropertyStore;
            IPropertyStore store;
            if (SHGetPropertyStoreForWindow(hwnd, ref iid, out store) == 0 && store != null)
            {
                try
                {
                    SetPropString(store, 5, appId);
                    SetPropString(store, 4, displayName);
                    SetPropString(store, 3, iconPath + ",0");
                    SetPropString(store, 2, relaunchCommand);
                    store.Commit();
                    return true;
                }
                finally
                {
                    Marshal.ReleaseComObject(store);
                }
            }
        }
        catch { }

        return false;
    }
}
'@

if (-not ([System.Management.Automation.PSTypeName]'AegisWin32Taskbar').Type) {
    Add-Type -TypeDefinition $AegisTaskbarCSharp -Language CSharp -ErrorAction SilentlyContinue | Out-Null
}
