package app.ottprime.navi.ui;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public final class ModePicker extends Activity {
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private void style(Button b, boolean active) {
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(active ? 0xFFFFBF32 : 0xFF16345B);
        bg.setCornerRadius(dp(14));
        b.setBackground(bg);
        b.setTextColor(active ? 0xFF03091B : Color.WHITE);
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF183D76,0xFF03091B}));
        TextView title = new TextView(this);
        title.setText("OTTPrime");
        title.setTextSize(34);
        title.setTextColor(Color.WHITE);
        title.setPadding(0,0,0,dp(26));
        root.addView(title);
        boolean starLast = getPreferences(MODE_PRIVATE).getBoolean("star",false);
        for (boolean star : new boolean[]{false,true}) {
            Button button = new Button(this);
            button.setText(star ? "Star" : "Navi");
            button.setAllCaps(false);
            button.setTextSize(21);
            button.setFocusable(true);
            button.setFocusableInTouchMode(false);
            style(button,false);
            button.setOnFocusChangeListener((v,focused)->style(button,focused));
            button.setOnClickListener(v->{
                getPreferences(MODE_PRIVATE).edit().putBoolean("star",star).apply();
                Intent intent = new Intent();
                intent.setClassName(this,star ? "app.ottprime.star.StarLauncher" : MainActivity.class.getName());
                startActivity(intent);
                finish();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    Math.min(dp(320),getResources().getDisplayMetrics().widthPixels-dp(40)),dp(62));
            lp.setMargins(0,dp(7),0,dp(7));
            root.addView(button,lp);
            if (star==starLast) button.requestFocus();
        }
        setContentView(root);
    }
}
