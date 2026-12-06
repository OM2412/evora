package org.evora;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Bounds JSON bodies even when Transfer-Encoding is chunked. */
@Component
public class RequestLimitFilter extends OncePerRequestFilter {
    static final int MAX_BYTES=16384;
    @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain)
            throws ServletException,IOException {
        if (!request.getRequestURI().equals("/api/v1/analysis") || !request.getMethod().equals("POST")) {
            chain.doFilter(request,response);return;
        }
        byte[] bytes=request.getInputStream().readNBytes(MAX_BYTES+1);
        if(bytes.length>MAX_BYTES) {
            response.setStatus(413);response.setContentType("application/problem+json");
            response.getWriter().write("{\"title\":\"Content Too Large\",\"status\":413,\"detail\":\"Analysis request exceeds 16 KiB\"}");return;
        }
        chain.doFilter(new HttpServletRequestWrapper(request) {
            @Override public ServletInputStream getInputStream() {
                ByteArrayInputStream input=new ByteArrayInputStream(bytes);
                return new ServletInputStream() {
                    public int read() {return input.read();}
                    public boolean isFinished() {return input.available()==0;}
                    public boolean isReady() {return true;}
                    public void setReadListener(ReadListener listener) {throw new UnsupportedOperationException("Blocking request body");}
                };
            }
            @Override public BufferedReader getReader() {return new BufferedReader(new InputStreamReader(getInputStream(),java.nio.charset.StandardCharsets.UTF_8));}
        },response);
    }
}
